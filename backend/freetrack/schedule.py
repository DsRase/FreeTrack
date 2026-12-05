"""Recurring task schedules and bounded calendar views."""
import json
from datetime import date, datetime, time, timedelta, timezone
from heapq import nsmallest
from typing import Literal
from uuid import NAMESPACE_URL, uuid5
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, StrictInt, model_validator
from sqlalchemy import JSON, Date, DateTime, ForeignKey, String, UniqueConstraint, or_, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from freetrack.auth import Access, require_access
from freetrack.db import Base, get_db, new_id
from freetrack.domain import Task, TaskEvent, apply_task_filters, get_item, matches_occurrence, now, output, task_query

router = APIRouter(prefix='/api/v1')


class Rule(BaseModel):
    model_config = ConfigDict(extra='forbid')
    start_date: date
    weekdays: list[StrictInt] = Field(min_length=1, max_length=7)
    interval_weeks: StrictInt = Field(default=1, ge=1, le=520)
    local_time: time
    duration_minutes: StrictInt = Field(ge=10, le=525600)
    timezone: str
    until_date: date | None = None

    @model_validator(mode='after')
    def valid_rule(self):
        if len(set(self.weekdays)) != len(self.weekdays) or any(x < 1 or x > 7 for x in self.weekdays):
            raise ValueError('Укажите дни недели от 1 до 7 без повторов')
        if self.local_time.tzinfo is not None:
            raise ValueError('Время должно быть локальным')
        if self.until_date and self.until_date < self.start_date:
            raise ValueError('Дата окончания раньше начала')
        try:
            ZoneInfo(self.timezone)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError('Неизвестный часовой пояс')
        return self


class LegacyRule(Rule):
    count: int | None = Field(default=None, ge=1, le=1000000)


class Series(Base):
    __tablename__ = 'schedule_series'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    task_id: Mapped[str] = mapped_column(ForeignKey('tasks.id'), index=True)
    rule: Mapped[dict] = mapped_column(JSON)
    stop_before: Mapped[date | None] = mapped_column(Date, nullable=True)


class ExceptionItem(Base):
    __tablename__ = 'schedule_exceptions'
    __table_args__ = (UniqueConstraint('series_id', 'occurrence_date'),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    series_id: Mapped[str] = mapped_column(ForeignKey('schedule_series.id'), index=True)
    occurrence_date: Mapped[date] = mapped_column(Date)
    start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    cancelled: Mapped[bool] = mapped_column(default=False)


def rule_for(series):
    return LegacyRule.model_validate(series.rule)


def occurrence_number(rule, day):
    if day < rule.start_date or (rule.until_date and day > rule.until_date):
        return 0
    start_week = rule.start_date - timedelta(days=rule.start_date.weekday())
    weeks = (day - start_week).days // 7
    if weeks % rule.interval_weeks or day.isoweekday() not in rule.weekdays:
        return 0
    first = sum(1 for x in rule.weekdays if x >= rule.start_date.isoweekday())
    if weeks == 0:
        return sum(1 for x in rule.weekdays if rule.start_date.isoweekday() <= x <= day.isoweekday())
    return first + (weeks // rule.interval_weeks - 1) * len(rule.weekdays) + sum(1 for x in rule.weekdays if x <= day.isoweekday())


def exists(series, day):
    rule = rule_for(series)
    number = occurrence_number(rule, day)
    return bool(number and (rule.count is None or number <= rule.count) and (series.stop_before is None or day < series.stop_before))


def last_count_date(series):
    rule = rule_for(series)
    if rule.count is None:
        return None
    weekdays = sorted(rule.weekdays)
    first = [day for day in weekdays if day >= rule.start_date.isoweekday()]
    if rule.count <= len(first):
        ordinal = rule.start_date.toordinal() + first[rule.count - 1] - rule.start_date.isoweekday()
    else:
        index = rule.count - len(first) - 1
        week = index // len(weekdays) + 1
        monday = rule.start_date.toordinal() - rule.start_date.weekday()
        ordinal = monday + week * rule.interval_weeks * 7 + weekdays[index % len(weekdays)] - 1
    ordinal = min(ordinal, date.max.toordinal())
    if rule.until_date:
        ordinal = min(ordinal, rule.until_date.toordinal())
    if series.stop_before:
        ordinal = min(ordinal, series.stop_before.toordinal() - 1)
    while ordinal >= rule.start_date.toordinal():
        day = date.fromordinal(ordinal)
        if exists(series, day):
            return day
        ordinal -= 1
    return None


def instant(rule, day):
    # UTC round-trip advances nonexistent wall times by the DST gap; fold=0 picks the first ambiguous time.
    return datetime.combine(day, rule.local_time, ZoneInfo(rule.timezone)).astimezone(timezone.utc)


def aware(value):
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def series_read(series):
    return {'id': series.id, 'task_id': series.task_id, 'rule': series.rule, 'stop_before': series.stop_before}


def create_series_for_task(db, access, task, recurrence):
    try:
        rule = Rule.model_validate(recurrence)
    except ValueError:
        raise HTTPException(422, 'Некорректное правило повторения')
    if db.scalar(select(Series.id).where(Series.task_id == task.id, Series.workspace_id == access.workspace_id)):
        raise HTTPException(409, 'У задачи уже есть серия')
    series = Series(id=new_id(), workspace_id=access.workspace_id, task_id=task.id, rule=rule.model_dump(mode='json'))
    db.add(series)
    return series


def get_series(db, access, series_id, lock=False):
    series = get_item(db, Series, series_id, access, lock=lock)
    get_item(db, Task, series.task_id, access)
    return series


def exception_read(item):
    return {'occurrence_date': item.occurrence_date, 'start_at': item.start_at, 'end_at': item.end_at, 'status': item.status, 'cancelled': item.cancelled}


def future_exceptions(db, series, day):
    return db.scalars(select(ExceptionItem).where(ExceptionItem.series_id == series.id, ExceptionItem.occurrence_date >= day).order_by(ExceptionItem.occurrence_date)).all()


def row(task, series, day, item=None):
    rule = rule_for(series)
    start = aware(item.start_at) if item and item.start_at else instant(rule, day)
    end = aware(item.end_at) if item and item.end_at else start + timedelta(minutes=rule.duration_minutes)
    data = output(task)
    data.update(id=str(uuid5(NAMESPACE_URL, f'freetrack:{series.id}:{day.isoformat()}')), task_id=task.id, series_id=series.id, occurrence_date=day.isoformat(), start_at=start, end_at=end, status=item.status if item and item.status else 'todo')
    due = aware(task.due_at) if task.due_at else end
    data['overdue'] = due < now() and data['status'] not in ('done', 'skipped')
    return data


@router.get('/calendar')
def calendar(q: str = '', status: str | None = None, project_id: str | None = None, type_id: str | None = None, priority_id: str | None = None, tag_id: str | None = None, overdue: bool | None = None, scheduled: bool | None = None, from_at: datetime | None = None, to_at: datetime | None = None, view: Literal['calendar', 'gantt'] = 'calendar', filters: str | None = None, limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0), db: Session = Depends(get_db), access: Access = Depends(require_access)):
    if not from_at or not to_at or from_at.tzinfo is None or to_at.tzinfo is None or to_at <= from_at or to_at - from_at > timedelta(days=366):
        raise HTTPException(422, 'Укажите период с часовым поясом не более 366 дней')
    start, end = aware(from_at), aware(to_at)
    matching = task_query(access, q, project_id, type_id, priority_id, tag_id)
    apply_task_filters(matching, db, access, filters)
    conditions = json.loads(filters) if filters else []
    dynamic_fields = {'status', 'start_at', 'end_at', 'due_at', 'overdue', 'scheduled'}
    dynamic = [c for c in conditions if c['field'] in dynamic_fields]
    matching = apply_task_filters(matching, db, access, [c for c in conditions if c['field'] not in dynamic_fields])

    matching_ids = matching.with_only_columns(Task.id)
    moved = select(ExceptionItem.id).where(ExceptionItem.series_id == Series.id, ExceptionItem.start_at < end, ExceptionItem.end_at > start).exists()
    series = db.scalars(select(Series).where(Series.workspace_id == access.workspace_id, Series.task_id.in_(matching_ids), or_(moved, (Series.rule['start_date'].as_string() <= (end + timedelta(days=2)).date().isoformat()) & or_(Series.stop_before.is_(None), Series.stop_before > (start - timedelta(days=367)).date())))).all()
    series_task_ids = {s.task_id for s in series}
    has_series = select(Series.id).where(Series.task_id == Task.id, Series.workspace_id == access.workspace_id).exists()
    stmt = matching.where(or_(Task.id.in_(series_task_ids), ~has_series & (Task.start_at < end) & (Task.end_at > start)))
    tasks = db.scalars(stmt).all()
    by_task = {}
    for s in series:
        by_task.setdefault(s.task_id, []).append(s)
    exceptions = db.scalars(select(ExceptionItem).where(ExceptionItem.series_id.in_([s.id for s in series]), or_((ExceptionItem.occurrence_date >= (start - timedelta(days=367)).date()) & (ExceptionItem.occurrence_date <= (end + timedelta(days=2)).date()), (ExceptionItem.start_at < end) & (ExceptionItem.end_at > start)))).all()
    exceptions_by_series = {}
    for item in exceptions:
        exceptions_by_series.setdefault(item.series_id, {})[item.occurrence_date] = item
    def entries():
        for task in tasks:
            if task.id not in by_task:
                if task.start_at and task.end_at and aware(task.start_at) < end and aware(task.end_at) > start:
                    yield output(task)
                continue
            for s in by_task[task.id]:
                rule = rule_for(s)
                items = exceptions_by_series.get(s.id, {})
                # Include moved exceptions even when their original date lies outside the queried range.
                days = {d for d, e in items.items() if e.start_at and e.end_at and aware(e.start_at) < end and aware(e.end_at) > start}
                first = (start - timedelta(minutes=rule.duration_minutes, days=2)).date()
                last = (end + timedelta(days=2)).date()
                d = max(first, rule.start_date)
                while d <= last:
                    days.add(d)
                    d += timedelta(days=1)
                for day in days:
                    if not exists(s, day):
                        continue
                    item = items.get(day)
                    if item and item.cancelled:
                        continue
                    entry = row(task, s, day, item)
                    if entry['start_at'] < end and entry['end_at'] > start:
                        yield entry

    total = 0
    def matching_entries():
        nonlocal total
        for entry in entries():
            if matches_occurrence(entry, dynamic) and (view == 'gantt' or aware(entry['end_at']) - aware(entry['start_at']) <= timedelta(hours=24)) and (status is None or entry['status'] == status) and (overdue is None or entry['overdue'] == overdue) and scheduled is not False:
                total += 1
                yield entry

    # shortcut: exact total expands matching series on every page, optimize after profiling.
    results = nsmallest(offset + limit, matching_entries(), key=lambda r: (aware(r['start_at']), r['id']))
    return {'items': results[offset:], 'total': total, 'limit': limit, 'offset': offset}


@router.get('/series/{series_id}')
def read_series(series_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    return series_read(get_series(db, access, series_id))


@router.post('/tasks/{task_id}/series')
def create_series(task_id: str, rule: Rule, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    task = get_item(db, Task, task_id, access, lock=True)
    series = create_series_for_task(db, access, task, rule.model_dump(mode='json'))
    db.commit()
    return series_read(series)


class Change(BaseModel):
    model_config = ConfigDict(extra='forbid')
    scope: Literal['one', 'following']
    start_at: datetime | None = None
    end_at: datetime | None = None
    status: Literal['todo', 'in_progress', 'done', 'skipped'] | None = None
    rule: Rule | None = None
    confirm: bool = False
    version: int | None = None


def checked(db, access, series_id, day):
    series = get_series(db, access, series_id, lock=True)
    if not exists(series, day):
        raise HTTPException(404, 'Вхождение не найдено')
    return series


@router.get('/series/{series_id}/occurrences/{day}/exceptions')
def preview(series_id: str, day: date, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    series = checked(db, access, series_id, day)
    rule = rule_for(series)
    remaining_count = rule.count - occurrence_number(rule, day) + 1 if rule.count is not None else None
    return {'items': [exception_read(x) for x in future_exceptions(db, series, day)], 'remaining_count': remaining_count, 'last_occurrence_date': last_count_date(series)}


@router.patch('/series/{series_id}/occurrences/{day}')
def update_occurrence(series_id: str, day: date, payload: Change, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    series = checked(db, access, series_id, day)
    task = get_item(db, Task, series.task_id, access, lock=True)
    if payload.version is not None and payload.version != task.version:
        raise HTTPException(409, 'Конфликт версии задачи')
    if payload.scope == 'following':
        if payload.rule is None or payload.rule.start_date != day or any(x is not None for x in (payload.start_at, payload.end_at, payload.status)):
            raise HTTPException(422, 'Для изменения серии укажите правило с датой начала выбранного вхождения')
        last = last_count_date(series)
        extends_count = last is not None and (payload.rule.until_date is None or payload.rule.until_date > last)
        if future_exceptions(db, series, day) or extends_count:
            if access.kind != 'session':
                raise HTTPException(403, 'Owner session required')
            if not payload.confirm:
                raise HTTPException(409, 'Подтвердите замену будущих исключений или ограничения серии')
        replacement = Series(id=new_id(), workspace_id=access.workspace_id, task_id=series.task_id, rule=payload.rule.model_dump(mode='json'), stop_before=series.stop_before)
        series.stop_before = day
        db.add(replacement)
        db.commit()
        return series_read(replacement)
    if payload.rule is not None:
        raise HTTPException(422, 'Правило меняется только для серии')
    if payload.start_at is not None and payload.version is None:
        raise HTTPException(409, 'Требуется версия задачи')
    if (payload.start_at is None) != (payload.end_at is None) or (payload.start_at and (payload.start_at.tzinfo is None or payload.end_at.tzinfo is None or payload.end_at - payload.start_at < timedelta(minutes=10))):
        raise HTTPException(422, 'Укажите интервал с часовым поясом длительностью не менее 10 минут')
    item = db.scalar(select(ExceptionItem).where(ExceptionItem.series_id == series.id, ExceptionItem.occurrence_date == day))
    if item is None:
        item = ExceptionItem(id=new_id(), series_id=series.id, occurrence_date=day)
        db.add(item)
    if payload.start_at is not None:
        item.start_at, item.end_at = payload.start_at, payload.end_at
    if payload.status is not None:
        if payload.status != (item.status or 'todo'):
            task = get_item(db, Task, series.task_id, access)
            db.add(TaskEvent(workspace_id=access.workspace_id, task_id=task.id, project_id=task.project_id, event=payload.status))
        item.status = payload.status
    item.cancelled = False
    task.version += 1
    db.commit()
    return row(get_item(db, Task, series.task_id, access), series, day, item)


@router.delete('/series/{series_id}/occurrences/{day}')
def delete_occurrence(series_id: str, day: date, scope: Literal['one', 'following'], confirm: bool = False, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    series = checked(db, access, series_id, day)
    if scope == 'following':
        if future_exceptions(db, series, day) and not confirm:
            raise HTTPException(409, 'Подтвердите замену будущих исключений')
        series.stop_before = day
    else:
        item = db.scalar(select(ExceptionItem).where(ExceptionItem.series_id == series.id, ExceptionItem.occurrence_date == day))
        if item is None:
            item = ExceptionItem(id=new_id(), series_id=series.id, occurrence_date=day)
            db.add(item)
        item.cancelled = True
    db.commit()
    return {'ok': True}
