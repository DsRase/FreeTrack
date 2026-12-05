"""Tasks, projects and workspace configuration."""
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, create_model
from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, case, cast, func, or_, select, text
from sqlalchemy.orm import Mapped, Session, mapped_column

from freetrack.auth import Access, LoginLimit, require_access
from freetrack.db import Base, get_db, new_id

router = APIRouter()
TAG_COLORS = ('#2563eb', '#7c3aed', '#be185d', '#b45309', '#047857', '#0e7490')


def now():
    return datetime.now(timezone.utc)


class Project(Base):
    __tablename__ = 'projects'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    title: Mapped[str] = mapped_column(String(500))
    description: Mapped[str] = mapped_column(Text, default='')
    goal: Mapped[str] = mapped_column(Text, default='')
    closed: Mapped[bool] = mapped_column(default=False)
    version: Mapped[int] = mapped_column(Integer, default=1)


class Taxonomy(Base):
    __tablename__ = 'taxonomy'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(200))
    position: Mapped[int] = mapped_column(default=0)
    is_default: Mapped[bool] = mapped_column(default=False)
    color: Mapped[str | None] = mapped_column(String(7), nullable=True)


class Task(Base):
    __tablename__ = 'tasks'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    title: Mapped[str] = mapped_column(String(500))
    description: Mapped[str] = mapped_column(Text, default='')
    status: Mapped[str] = mapped_column(String(20), default='todo', index=True)
    project_id: Mapped[str | None] = mapped_column(ForeignKey('projects.id'), nullable=True, index=True)
    type_id: Mapped[str] = mapped_column(ForeignKey('taxonomy.id'))
    priority_id: Mapped[str | None] = mapped_column(ForeignKey('taxonomy.id'), nullable=True)
    tags: Mapped[list] = mapped_column(JSON, default=list)
    start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    version: Mapped[int] = mapped_column(default=1)
    position: Mapped[int] = mapped_column(Integer, default=0)
    custom_values: Mapped[dict] = mapped_column(JSON, default=dict)


class TaskOrder(Base):
    __tablename__ = 'task_order'
    workspace_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    version: Mapped[int] = mapped_column(Integer, default=1)


class CustomField(Base):
    __tablename__ = 'custom_fields'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    name: Mapped[str] = mapped_column(String(200))
    kind: Mapped[str] = mapped_column(String(20))
    options: Mapped[list] = mapped_column(JSON, default=list)
    allowed_ids: Mapped[list] = mapped_column(JSON, default=list)


class TaskEvent(Base):
    __tablename__ = 'task_events'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    task_id: Mapped[str] = mapped_column(String(36), index=True)
    project_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    event: Mapped[str] = mapped_column(String(30))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class TaskLink(Base):
    __tablename__ = 'task_links'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    source_id: Mapped[str] = mapped_column(ForeignKey('tasks.id'), index=True)
    target_id: Mapped[str] = mapped_column(ForeignKey('tasks.id'), index=True)
    kind: Mapped[str] = mapped_column(String(20))


class Board(Base):
    __tablename__ = 'boards'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    title: Mapped[str] = mapped_column(String(500))
    project_id: Mapped[str | None] = mapped_column(ForeignKey('projects.id'), nullable=True)
    blocks: Mapped[list] = mapped_column(JSON, default=list)
    version: Mapped[int] = mapped_column(default=1)


class Template(Base):
    __tablename__ = 'templates'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    workspace_id: Mapped[str] = mapped_column(String(36), index=True)
    title: Mapped[str] = mapped_column(String(500))
    kind: Mapped[str] = mapped_column(String(20))
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    version: Mapped[int] = mapped_column(default=1)


class Idempotency(Base):
    __tablename__ = 'idempotency_keys'
    key: Mapped[str] = mapped_column(String(255), primary_key=True)
    workspace_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    path: Mapped[str] = mapped_column(String(100), primary_key=True)
    response: Mapped[dict] = mapped_column(JSON)
    request: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Payload(BaseModel):
    model_config = ConfigDict(extra='forbid')
    title: str | None = Field(default=None, max_length=500)
    description: str | None = None
    goal: str | None = None
    closed: bool | None = None
    status: str | None = None
    project_id: str | None = None
    type_id: str | None = None
    priority_id: str | None = None
    tags: list[str] | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    due_at: datetime | None = Field(default=None, description='Исторический отдельный срок. Запись нового ненулевого срока запрещена; null очищает старый срок.')
    version: int | None = None
    blocks: list[dict] | None = None
    kind: str | None = None
    data: dict | None = None
    recurrence: dict | None = Field(default=None, description='Правило повтора; новые правила с ограничением count не поддерживаются, ранее сохранённые читаются.')
    confirm_close: bool | None = None
    confirm_move: bool | None = None
    custom_values: dict | None = None


def output(obj):
    result = {column.name: getattr(obj, column.name) for column in obj.__table__.columns if column.name != 'workspace_id'}
    if isinstance(obj, Task):
        due = obj.due_at or obj.end_at
        if due and due.tzinfo is None:
            due = due.replace(tzinfo=timezone.utc)
        result['overdue'] = bool(due and due < now() and obj.status not in ('done', 'skipped'))
    return result


def get_item(db, cls, item_id, access, lock=False):
    stmt = select(cls).where(cls.id == item_id, cls.workspace_id == access.workspace_id)
    if cls is Task:
        stmt = stmt.where(Task.deleted_at.is_(None))
    obj = db.scalar(stmt.with_for_update() if lock else stmt)
    if obj is None:
        raise HTTPException(404, 'Объект не найден')
    return obj


def validate_task(db, access, values):
    if not values.get('title', '').strip():
        raise HTTPException(422, 'Название обязательно')
    if values.get('status') not in ('todo', 'in_progress', 'done', 'skipped'):
        raise HTTPException(422, 'Неизвестный статус')
    start, end = values.get('start_at'), values.get('end_at')
    for value in (start, end, values.get('due_at')):
        if value is not None and value.tzinfo is None:
            raise HTTPException(422, 'Укажите часовой пояс времени')
    if (start is None) != (end is None) or (start is not None and end - start < timedelta(minutes=10)):
        raise HTTPException(422, 'Интервал должен содержать начало и конец и длиться не менее 10 минут')
    if values.get('project_id'):
        get_item(db, Project, values['project_id'], access)
    for key, kind in (('type_id', 'type'), ('priority_id', 'priority')):
        if values.get(key):
            tax = get_item(db, Taxonomy, values[key], access)
            if tax.kind != kind:
                raise HTTPException(422, 'Неверный тип справочника')
    for tag in values.get('tags') or []:
        if get_item(db, Taxonomy, tag, access).kind != 'tag':
            raise HTTPException(422, 'Неверный тег')


def default_type(db, access):
    db.scalar(select(LoginLimit).where(LoginLimit.id == 1).with_for_update())
    result = db.scalar(select(Taxonomy).where(Taxonomy.workspace_id == access.workspace_id, Taxonomy.kind == 'type', Taxonomy.is_default.is_(True)))
    if not result:
        result = Taxonomy(id=new_id(), workspace_id=access.workspace_id, kind='type', name='Задача', is_default=True)
        db.add(result)
        db.flush()
    return result.id


def task_query(access, q='', project_id=None, type_id=None, priority_id=None, tag_id=None):
    def escape_like(value):
        return value.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
    stmt = select(Task).where(Task.workspace_id == access.workspace_id, Task.deleted_at.is_(None))
    if q:
        q = escape_like(q)
        stmt = stmt.where(or_(Task.title.ilike(f'%{q}%', escape='\\'), Task.description.ilike(f'%{q}%', escape='\\')))
    for column, value in ((Task.project_id, project_id), (Task.type_id, type_id), (Task.priority_id, priority_id)):
        if value is not None:
            stmt = stmt.where(column == value)
    if tag_id:
        stmt = stmt.where(Task.tags.cast(String).like(f'%"{escape_like(tag_id)}"%', escape='\\'))
    return stmt


def validate_custom_values(db, access, values, previous):
    if not isinstance(values, dict) or len(values) > 100:
        raise HTTPException(422, 'Неверные пользовательские поля')
    for key, value in values.items():
        field = get_item(db, CustomField, key, access)
        if value is None or value == previous.get(key):
            continue
        if field.kind == 'text':
            valid = isinstance(value, str) and len(value) <= 10000
        elif field.kind in ('select', 'multi_select'):
            vals = value if field.kind == 'multi_select' else [value]
            valid = isinstance(vals, list) and all(isinstance(x, str) and x in field.options for x in vals) and len(set(vals)) == len(vals)
        elif field.kind in ('task', 'project'):
            valid = isinstance(value, str)
            if valid:
                get_item(db, Task if field.kind == 'task' else Project, value, access)
                valid = not field.allowed_ids or value in field.allowed_ids
        elif field.kind in ('date', 'range'):
            try:
                if field.kind == 'date':
                    from datetime import date
                    date.fromisoformat(value)
                else:
                    start, end = datetime.fromisoformat(value['start']), datetime.fromisoformat(value['end'])
                    if start.tzinfo is None or end.tzinfo is None or end < start:
                        raise ValueError()
                valid = True
            except (ValueError, TypeError, KeyError):
                valid = False
        else:
            valid = False
        if not valid:
            raise HTTPException(422, 'Недопустимое значение пользовательского поля')


class CustomFieldInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    kind: str
    options: list[str] = Field(default_factory=list, max_length=200)
    allowed_ids: list[str] = Field(default_factory=list, max_length=200)


def check_field(payload, db, access):
    if not payload.name.strip() or payload.kind not in ('text', 'select', 'multi_select', 'date', 'task', 'project', 'range'):
        raise HTTPException(422, 'Неверное определение поля')
    if len(set(payload.options)) != len(payload.options) or any(not x.strip() or len(x) > 200 for x in payload.options):
        raise HTTPException(422, 'Неверные варианты')
    if payload.allowed_ids and payload.kind not in ('task', 'project'):
        raise HTTPException(422, 'Ограничения ссылок недопустимы')
    for item in payload.allowed_ids:
        get_item(db, Task if payload.kind == 'task' else Project, item, access)


@router.get('/custom-fields')
def list_custom_fields(db: Session = Depends(get_db), access: Access = Depends(require_access)):
    return list_objects(CustomField, db, access, 200, 0)


@router.post('/custom-fields')
def create_custom_field(payload: CustomFieldInput, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    check_field(payload, db, access)
    item = CustomField(id=new_id(), workspace_id=access.workspace_id, **payload.model_dump())
    db.add(item)
    db.commit()
    return output(item)


@router.patch('/custom-fields/{item_id}')
def update_custom_field(item_id: str, payload: CustomFieldInput, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    item = get_item(db, CustomField, item_id, access, lock=True)
    check_field(payload, db, access)
    if item.kind != payload.kind:
        raise HTTPException(422, 'Тип поля нельзя изменить')
    item.name, item.options, item.allowed_ids = payload.name, payload.options, payload.allowed_ids
    db.commit()
    return output(item)


@router.delete('/custom-fields/{item_id}')
def delete_custom_field(item_id: str, confirm: bool = False, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    item = get_item(db, CustomField, item_id, access, lock=True)
    tasks = db.scalars(select(Task).where(Task.workspace_id == access.workspace_id).with_for_update()).all()
    used = [task for task in tasks if item_id in task.custom_values]
    if used and not confirm:
        raise HTTPException(409, {'message': 'Подтвердите удаление значений', 'affected_count': len(used)})
    for task in used:
        task.custom_values = {k: v for k, v in task.custom_values.items() if k != item_id}
        task.version += 1
    db.delete(item)
    db.commit()
    return {'ok': True}


FILTER_FIELDS = {
    'title': ('Название', 'text'), 'description': ('Описание', 'text'),
    'status': ('Статус', 'status'), 'project_id': ('Проект', 'project'),
    'type_id': ('Тип', 'type'), 'priority_id': ('Приоритет', 'priority'),
    'tag_id': ('Тег', 'tag'), 'start_at': ('Начало', 'datetime'),
    'end_at': ('Окончание', 'datetime'), 'due_at': ('Срок', 'datetime'),
    'overdue': ('Просрочено', 'bool'), 'scheduled': ('Запланировано', 'bool'),
    'series': ('Повтор', 'bool'), 'attachments': ('Вложения', 'bool'), 'links': ('Связи', 'bool'),
}


def filter_registry(db, access):
    fields = [{'key': key, 'label': label, 'type': kind, 'operators': ['eq', 'ne'] + ([] if kind == 'bool' else ['empty']) + (['contains'] if kind == 'text' else []) + (['before', 'after'] if kind in ('datetime', 'date') else [])} for key, (label, kind) in FILTER_FIELDS.items()]
    english = {'title': 'Title', 'description': 'Description', 'status': 'Status', 'project_id': 'Project', 'type_id': 'Type', 'priority_id': 'Priority', 'tag_id': 'Tag', 'start_at': 'Start', 'end_at': 'End', 'due_at': 'Due', 'overdue': 'Overdue', 'scheduled': 'Scheduled', 'series': 'Repeat', 'attachments': 'Attachments', 'links': 'Links'}
    aliases = {'title': ['title', 'название'], 'description': ['description', 'описание'], 'status': ['status', 'статус'], 'project_id': ['project', 'проект'], 'type_id': ['type', 'тип'], 'priority_id': ['priority', 'приоритет'], 'tag_id': ['tag', 'тег'], 'start_at': ['start', 'начало'], 'end_at': ['end', 'окончание'], 'due_at': ['due', 'срок'], 'overdue': ['overdue', 'просрочено'], 'scheduled': ['scheduled', 'расписание'], 'series': ['repeat', 'повтор'], 'attachments': ['attachments', 'вложения'], 'links': ['links', 'связи']}
    for field in fields:
        field['labels'] = {'ru': field['label'], 'en': english[field['key']]}
        field['aliases'] = aliases[field['key']]
    fields += [{'key': 'custom:' + f.id, 'label': f.name, 'labels': {'ru': f.name, 'en': f.name}, 'aliases': [f.id], 'type': f.kind, 'operators': (['contains', 'empty'] if f.kind == 'multi_select' else ['before', 'after', 'empty'] if f.kind == 'range' else ['eq', 'ne', 'empty'] + (['contains'] if f.kind == 'text' else []) + (['before', 'after'] if f.kind == 'date' else []))} for f in db.scalars(select(CustomField).where(CustomField.workspace_id == access.workspace_id))]
    return fields


@router.get('/task-filters')
def list_task_filters(db: Session = Depends(get_db), access: Access = Depends(require_access)):
    return {'items': filter_registry(db, access)}


def apply_task_filters(stmt, db, access, filters):
    import json
    from freetrack.schedule import Series
    from freetrack.attachments import Attachment
    if filters is None or filters == '' or filters == []:
        return stmt
    try:
        conditions = json.loads(filters) if isinstance(filters, str) else filters
    except (ValueError, TypeError):
        raise HTTPException(422, 'Неверные фильтры')
    if not isinstance(conditions, list) or len(conditions) > 30:
        raise HTTPException(422, 'Неверные фильтры')
    registry = {f['key']: f for f in filter_registry(db, access)}
    custom = {f.id: f for f in db.scalars(select(CustomField).where(CustomField.workspace_id == access.workspace_id))}
    for condition in conditions:
        if not isinstance(condition, dict) or set(condition) - {'field', 'op', 'value'}:
            raise HTTPException(422, 'Неверное условие')
        field, op, value = condition.get('field'), condition.get('op'), condition.get('value')
        if not isinstance(field, str) or not isinstance(op, str) or field not in registry or op not in registry[field]['operators']:
            raise HTTPException(422, 'Неизвестный фильтр или оператор')
        kind = registry[field]['type']
        if op != 'empty' and ((kind == 'bool' and not isinstance(value, bool)) or (kind != 'bool' and (not isinstance(value, str) or len(value) > 500))):
            raise HTTPException(422, 'Неверное значение фильтра')
        if field.startswith('custom:'):
            definition = custom[field[7:]]
            column = Task.custom_values[field[7:]].as_string()
            if op != 'empty':
                if kind in ('task', 'project'):
                    get_item(db, Task if kind == 'task' else Project, value, access)
                    if definition.allowed_ids and value not in definition.allowed_ids:
                        raise HTTPException(422, 'Ссылка недоступна для этого поля')
                if kind in ('select', 'multi_select') and value not in definition.options:
                    raise HTTPException(422, 'Неизвестный вариант поля')
                if kind == 'date':
                    from datetime import date
                    try:
                        date.fromisoformat(value)
                    except ValueError:
                        raise HTTPException(422, 'Неверная дата')
                if kind == 'range':
                    try:
                        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
                        if parsed.tzinfo is None:
                            raise ValueError()
                    except ValueError:
                        raise HTTPException(422, 'Неверная дата')
                    edge = Task.custom_values[field[7:]]['end' if op == 'before' else 'start'].as_string()
                    if db.bind.dialect.name == 'sqlite':
                        column = func.datetime(edge)
                        value = func.datetime(value)
                    else:
                        column = edge.cast(DateTime(timezone=True))
                        value = parsed
                if kind == 'multi_select':
                    if db.bind.dialect.name == 'sqlite':
                        values = func.json_each(Task.custom_values[field[7:]]).table_valued('value')
                    else:
                        array = Task.custom_values[field[7:]]
                        safe_array = case((func.json_typeof(array) == 'array', array), else_=cast('[]', JSON))
                        values = func.json_array_elements_text(safe_array).table_valued('value').render_derived()
                    stmt = stmt.where(select(1).select_from(values).where(values.c.value == value).exists())
                    continue
        elif field == 'tag_id':
            if op != 'empty':
                tag = get_item(db, Taxonomy, value, access)
                if tag.kind != 'tag':
                    raise HTTPException(422, 'Неверный тег')
            column = Task.tags.cast(String)
            if op != 'empty':
                value = '"' + value + '"'
                if op in ('eq', 'ne'):
                    escaped = value.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
                    expression = column.ilike('%' + escaped + '%', escape='\\')
                    stmt = stmt.where(expression if op == 'eq' else ~expression)
                    continue
        elif field in ('overdue', 'scheduled', 'series', 'attachments', 'links'):
            if not isinstance(value, bool) or op not in ('eq', 'ne'):
                raise HTTPException(422, 'Ожидается логическое значение')
            has_series = select(Series.id).where(Series.task_id == Task.id, Series.workspace_id == access.workspace_id).exists()
            column = {'overdue': (func.coalesce(Task.due_at, Task.end_at) < now()) & Task.status.not_in(('done', 'skipped')), 'scheduled': or_(Task.start_at.is_not(None), has_series), 'series': has_series, 'attachments': select(Attachment.id).where(Attachment.task_id == Task.id, Attachment.state == 'ready').exists(), 'links': select(TaskLink.id).where(TaskLink.workspace_id == access.workspace_id, or_(TaskLink.source_id == Task.id, TaskLink.target_id == Task.id)).exists()}[field]
            stmt = stmt.where(func.coalesce(column, False) == (value if op == 'eq' else not value))
            continue
        else:
            column = func.coalesce(Task.due_at, Task.end_at) if field == 'due_at' else getattr(Task, field)
            if kind in ('project', 'type', 'priority') and value is not None:
                obj = get_item(db, Project if kind == 'project' else Taxonomy, value, access)
                if kind != 'project' and obj.kind != kind:
                    raise HTTPException(422, 'Неверный элемент справочника')
            if kind == 'status' and value not in ('todo', 'in_progress', 'done', 'skipped') and op != 'empty':
                raise HTTPException(422, 'Неверный статус')
            if kind == 'datetime' and op != 'empty':
                try:
                    value = datetime.fromisoformat(value.replace('Z', '+00:00'))
                    if value.tzinfo is None: raise ValueError()
                except (ValueError, AttributeError):
                    raise HTTPException(422, 'Неверная дата')
        if op == 'empty':
            expression = column == '[]' if field == 'tag_id' else column.is_(None)
        elif op == 'contains':
            escaped = value.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
            expression = column.ilike('%' + escaped + '%', escape='\\')
        elif op == 'eq': expression = column == value
        elif op == 'ne': expression = column != value
        elif op == 'before': expression = column < value
        else: expression = column > value
        stmt = stmt.where(expression)
    return stmt


def lock_task_order(db, access):
    db.scalar(select(LoginLimit).where(LoginLimit.id == 1).with_for_update())
    order = db.get(TaskOrder, access.workspace_id)
    if order is None:
        order = TaskOrder(workspace_id=access.workspace_id, version=1)
        db.add(order)
        db.flush()
    return order


def matches_occurrence(entry, conditions):
    for condition in conditions:
        field, op, expected = condition['field'], condition['op'], condition.get('value')
        value = entry.get(field)
        if field == 'scheduled':
            value = True
        elif field == 'due_at':
            value = value or entry.get('end_at')
        if field in ('start_at', 'end_at', 'due_at'):
            if value and value.tzinfo is None:
                value = value.replace(tzinfo=timezone.utc)
            if op != 'empty':
                expected = datetime.fromisoformat(expected.replace('Z', '+00:00'))
        if op == 'empty': matched = value is None
        elif op == 'eq': matched = value == expected
        elif op == 'ne': matched = value is not None and value != expected
        elif op == 'before': matched = value is not None and value < expected
        else: matched = value is not None and value > expected
        if not matched:
            return False
    return True


class OrderInput(BaseModel):
    task_id: str
    anchor_id: str
    placement: str
    version: int


@router.patch('/tasks/order')
def reorder_tasks(payload: OrderInput, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    """При конфликте версии (409) перечитайте список и повторите перемещение."""
    order = lock_task_order(db, access)
    if order.version != payload.version:
        raise HTTPException(409, 'Порядок изменился; обновите данные')
    if payload.placement not in ('before', 'after') or payload.task_id == payload.anchor_id:
        raise HTTPException(422, 'Неверное перемещение')
    tasks = db.scalars(select(Task).where(Task.workspace_id == access.workspace_id, Task.deleted_at.is_(None)).order_by(Task.position, Task.created_at, Task.id).with_for_update()).all()
    by_id = {task.id: task for task in tasks}
    if payload.task_id not in by_id or payload.anchor_id not in by_id or by_id[payload.task_id].status not in ('todo', 'in_progress') or by_id[payload.anchor_id].status not in ('todo', 'in_progress'):
        raise HTTPException(404, 'Задача или сосед недоступны')
    task = by_id[payload.task_id]
    tasks.remove(task)
    index = tasks.index(by_id[payload.anchor_id]) + (payload.placement == 'after')
    tasks.insert(index, task)
    for index, row in enumerate(tasks, 1):
        row.position = index
    order.version += 1
    db.commit()
    return {'version': order.version}


def encode_manual_cursor(task_id, version, scope, offset=None):
    import base64
    import json
    data = json.dumps({'id': task_id, 'version': version, 'scope': scope, 'offset': offset}, separators=(',', ':')).encode()
    return base64.urlsafe_b64encode(data).decode().rstrip('=')


def decode_manual_cursor(cursor, version, scope):
    import base64
    import binascii
    import json
    try:
        data = json.loads(base64.urlsafe_b64decode(cursor + '=' * (-len(cursor) % 4)))
        if not isinstance(data, dict) or not isinstance(data.get('id'), str) or type(data.get('version')) is not int or data.get('scope') != scope or (data.get('offset') is not None and (type(data['offset']) is not int or data['offset'] < 0)):
            raise ValueError()
    except (ValueError, TypeError, binascii.Error, UnicodeDecodeError):
        raise HTTPException(422, 'Неверный курсор')
    if data['version'] != version:
        raise HTTPException(409, 'Порядок изменился; обновите данные')
    return data


def archive_page_keys(ordinary, exceptions, offset, limit):
    from heapq import merge
    from itertools import islice
    return list(islice(merge(ordinary, exceptions, key=lambda row: row[0]), offset, offset + limit))


def archive_key(created, item_id):
    return (created.replace(tzinfo=timezone.utc) if created.tzinfo is None else created.astimezone(timezone.utc), item_id)


@router.get('/tasks')
def list_tasks(q: str = '', scope: str | None = Query(None, description='active: открытые задачи; archive: закрытые задачи и вхождения. Без параметра возвращаются все задачи.'), sort: str | None = Query(None, description='manual: сохранённый порядок с версионированным непрозрачным курсором.'), filters: str | None = Query(None, max_length=12000, description='JSON-массив условий {field, op, value}; доступные поля и операторы выдаёт /task-filters. Условия объединяются через AND.'), status: str | None = None, project_id: str | None = None, type_id: str | None = None, priority_id: str | None = None, tag_id: str | None = None, overdue: bool | None = None, scheduled: bool | None = None, from_at: datetime | None = None, to_at: datetime | None = None, limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0), cursor: str | None = None, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    """Поиск задач. После 409 обновите первую страницу и повторите запрос с новым курсором.

    Старый due_at учитывается при расчёте срока; новые отдельные сроки недоступны.
    Архив включает сохранённые закрытые вхождения повторяющихся задач.
    """
    from sqlalchemy import func
    from freetrack.schedule import Series
    if any(value is not None and value.tzinfo is None for value in (from_at, to_at)):
        raise HTTPException(422, 'Укажите часовой пояс времени')
    if scope not in (None, 'active', 'archive') or sort not in (None, 'manual'):
        raise HTTPException(422, 'Неверная область или сортировка')
    order = db.get(TaskOrder, access.workspace_id)
    order_version = order.version if order else 1
    if cursor and sort == 'manual':
        cursor_data = decode_manual_cursor(cursor, order_version, scope)
        cursor = cursor_data['id']
        if scope == 'archive' and cursor_data['offset'] is not None:
            offset = cursor_data['offset']
    stmt = task_query(access, q, project_id, type_id, priority_id, tag_id)
    archive_base = stmt
    if scope:
        closed = Task.status.in_(('done', 'skipped'))
        stmt = stmt.where(closed if scope == 'archive' else ~closed)
    stmt = apply_task_filters(stmt, db, access, filters)
    has_series = select(Series.id).where(Series.task_id == Task.id, Series.workspace_id == access.workspace_id).exists()
    if status is not None:
        stmt = stmt.where(Task.status == status)
    if scheduled is not None:
        condition = or_(Task.start_at.is_not(None), has_series)
        stmt = stmt.where(condition if scheduled else ~condition)
    if overdue is not None:
        condition = (func.coalesce(Task.due_at, Task.end_at) < now()) & Task.status.not_in(('done', 'skipped'))
        stmt = stmt.where(condition if overdue else ~func.coalesce(condition, False))
    if from_at:
        stmt = stmt.where(Task.end_at > from_at)
    if to_at:
        stmt = stmt.where(Task.start_at < to_at)
    if scope == 'archive':
        from freetrack.schedule import ExceptionItem, row
        import json
        conditions = json.loads(filters) if filters else []
        dynamic_names = {'status', 'start_at', 'end_at', 'due_at', 'overdue', 'scheduled'}
        dynamic = [condition for condition in conditions if condition['field'] in dynamic_names]
        base = apply_task_filters(archive_base, db, access, [condition for condition in conditions if condition['field'] not in dynamic_names])
        candidates = db.execute(select(Task, Series, ExceptionItem).join(Series, Series.task_id == Task.id).join(ExceptionItem, ExceptionItem.series_id == Series.id).where(Task.id.in_(base.with_only_columns(Task.id)), Series.workspace_id == access.workspace_id, ExceptionItem.status.in_(('done', 'skipped')), ExceptionItem.cancelled.is_(False))).all()
        exceptions = []
        for task, series, exception in candidates:
            if status is not None and exception.status != status:
                continue
            item = row(task, series, exception.occurrence_date, exception)
            item['series'] = True
            item['scheduled'] = True
            if not matches_occurrence(item, dynamic) or scheduled is False or (overdue is not None and item['overdue'] != overdue):
                continue
            if from_at and item['end_at'] <= from_at or to_at and item['start_at'] >= to_at:
                continue
            exceptions.append(item)
        exceptions.sort(key=lambda item: archive_key(item['created_at'], item['id']))
        ordinary = stmt.subquery()
        total = db.scalar(select(func.count()).select_from(ordinary)) + len(exceptions)
        key_stmt = stmt.with_only_columns(Task.created_at, Task.id).order_by(Task.created_at, Task.id)
        scan_offset = offset
        if cursor:
            anchor = next((item for item in exceptions if item['id'] == cursor), None)
            if anchor is None:
                anchor_task = db.scalar(stmt.where(Task.id == cursor))
                if anchor_task is None:
                    raise HTTPException(404, 'Курсор недоступен')
                anchor = output(anchor_task)
            anchor_key = archive_key(anchor['created_at'], anchor['id'])
            key_stmt = key_stmt.where(or_(Task.created_at > anchor['created_at'], (Task.created_at == anchor['created_at']) & (Task.id > anchor['id'])))
            exceptions = [item for item in exceptions if archive_key(item['created_at'], item['id']) > anchor_key]
            if sort != 'manual':
                offset = total - len(exceptions) - db.scalar(select(func.count()).select_from(ordinary).where(or_(ordinary.c.created_at > anchor['created_at'], (ordinary.c.created_at == anchor['created_at']) & (ordinary.c.id > anchor['id']))))
            scan_offset = 0
        ordinary_rows = db.execute(key_stmt.execution_options(yield_per=500))
        ordinary_keys = ((archive_key(created, item_id), item_id, None) for created, item_id in ordinary_rows)
        exception_keys = ((archive_key(item['created_at'], item['id']), item['id'], item) for item in exceptions)
        selected = archive_page_keys(ordinary_keys, exception_keys, scan_offset, limit)
        ordinary_rows.close()
        task_ids = [item_id for _, item_id, item in selected if item is None]
        tasks = db.scalars(stmt.where(Task.id.in_(task_ids))).all() if task_ids else []
        series_ids = set(db.scalars(select(Series.task_id).where(Series.workspace_id == access.workspace_id, Series.task_id.in_(task_ids))))
        by_id = {task.id: output(task) | {'series': task.id in series_ids, 'scheduled': bool(task.start_at or task.id in series_ids)} for task in tasks}
        page = [item if item is not None else by_id[item_id] for _, item_id, item in selected]
        next_cursor = None
        if page and offset + len(page) < total:
            next_cursor = encode_manual_cursor(page[-1]['id'], order_version, scope, offset + len(page)) if sort == 'manual' else page[-1]['id']
        return {'items': page, 'total': total, 'limit': limit, 'offset': offset, 'next_cursor': next_cursor, 'order_version': order_version}
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    if cursor:
        anchor = get_item(db, Task, cursor, access)
        if sort == 'manual':
            stmt = stmt.where(or_(Task.position > anchor.position, (Task.position == anchor.position) & (Task.id > anchor.id)))
        else:
            stmt = stmt.where(or_(Task.created_at > anchor.created_at, (Task.created_at == anchor.created_at) & (Task.id > anchor.id)))
    ordering = (Task.position, Task.id) if sort == 'manual' else (Task.created_at, Task.id)
    rows = db.scalars(stmt.order_by(*ordering).offset(offset if not cursor else 0).limit(limit + 1)).all()
    rows = rows[:limit + 1]
    series_tasks = set(db.scalars(select(Series.task_id).where(Series.workspace_id == access.workspace_id, Series.task_id.in_([x.id for x in rows[:limit]]))))
    items = []
    for task in rows[:limit]:
        item = output(task)
        item['series'] = task.id in series_tasks
        item['scheduled'] = bool(task.start_at or item['series'])
        items.append(item)
    next_cursor = rows[limit - 1].id if len(rows) > limit else None
    if next_cursor and sort == 'manual':
        next_cursor = encode_manual_cursor(next_cursor, order_version, scope)
    return {'items': items, 'total': total, 'limit': limit, 'offset': offset, 'next_cursor': next_cursor, 'order_version': order_version}


def list_objects(cls, db, access, limit, offset):
    from sqlalchemy import func
    stmt = select(cls).where(cls.workspace_id == access.workspace_id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    return {'items': [output(x) for x in db.scalars(stmt.order_by(cls.id).offset(offset).limit(limit))], 'total': total, 'limit': limit, 'offset': offset}


def validate_config(cls, values):
    for column in cls.__table__.columns:
        if not column.nullable and column.name in values and values[column.name] is None:
            raise HTTPException(422, f'Поле {column.name} не может быть null')
    if cls is Board and 'blocks' in values:
        from freetrack.boards import validate_blocks
        validate_blocks(values['blocks'])
    if cls is Template and 'data' in values:
        data = values['data']
        allowed = {'title', 'description', 'goal', 'project_id', 'type_id', 'priority_id', 'tags', 'recurrence'}
        if not isinstance(data, dict) or set(data) - allowed:
            raise HTTPException(422, 'Неверные данные шаблона')


def create_object(cls, payload, db, access, key=None, commit=True):
    values = payload.model_dump(exclude_unset=True)
    request = payload.model_dump(exclude_unset=True, mode='json')
    path = cls.__tablename__
    recurrence = values.pop('recurrence', None)
    if key:
        previous = db.get(Idempotency, (key, access.workspace_id, path))
        if previous and (previous.created_at.replace(tzinfo=timezone.utc) if previous.created_at.tzinfo is None else previous.created_at) <= now() - timedelta(hours=24):
            db.delete(previous)
            db.flush()
            previous = None
        if previous:
            if previous.request != request:
                raise HTTPException(409, 'Ключ уже использован для другого запроса')
            return previous.response
    if not (values.get('title') or '').strip():
        raise HTTPException(422, 'Название обязательно')
    values.pop('version', None)
    values.pop('confirm_close', None)
    values.pop('confirm_move', None)
    validate_config(cls, values)
    if cls is Task:
        if values.get('due_at') is not None:
            raise HTTPException(422, 'Отдельный срок больше не поддерживается')
        values.setdefault('status', 'todo')
        values['type_id'] = values.get('type_id') or default_type(db, access)
        values.setdefault('tags', [])
        validate_task(db, access, values)
        validate_custom_values(db, access, values.get('custom_values') or {}, {})
        order = lock_task_order(db, access)
        order.version += 1
        values['position'] = (db.scalar(select(func.max(Task.position)).where(Task.workspace_id == access.workspace_id)) or 0) + 1
    validate_config(cls, values)
    board_id = new_id() if cls is Board else None
    if cls is Board:
        from freetrack.boards import normalize_blocks, validate_card_references
        if values.get('project_id'):
            get_item(db, Project, values['project_id'], access)
        values['blocks'] = normalize_blocks(values.get('blocks', []), board_id)
        validate_config(cls, values)
        validate_card_references(db, access, values['blocks'], values.get('project_id'))
    if cls is Template and values.get('kind') not in ('task', 'project'):
        raise HTTPException(422, 'Тип шаблона должен быть task или project')
    allowed = {c.name for c in cls.__table__.columns} - {'id', 'workspace_id', 'version', 'created_at', 'deleted_at'}
    if set(values) - allowed:
        raise HTTPException(422, 'Недопустимые поля')
    obj = cls(id=board_id or new_id(), workspace_id=access.workspace_id, **values)
    db.add(obj)
    db.flush()
    if cls is Task:
        db.add(TaskEvent(workspace_id=access.workspace_id, task_id=obj.id, project_id=obj.project_id, event='created'))
        if recurrence is not None:
            from freetrack.schedule import create_series_for_task
            create_series_for_task(db, access, obj, recurrence)
    result = output(obj)
    if key:
        from fastapi.encoders import jsonable_encoder
        db.add(Idempotency(key=key, workspace_id=access.workspace_id, path=path, request=request, response=jsonable_encoder(result)))
    if commit:
        db.commit()
    else:
        db.flush()
    return result


def update_object(cls, item_id, payload, db, access, commit=True):
    if cls is Task:
        lock_task_order(db, access)
    obj = get_item(db, cls, item_id, access, lock=True)
    values = payload.model_dump(exclude_unset=True)
    version = values.pop('version', None)
    confirm_close = values.pop('confirm_close', False)
    confirm_move = values.pop('confirm_move', False)
    if version is None or version != obj.version:
        raise HTTPException(409, 'Версия изменилась; обновите данные')
    allowed = {c.name for c in cls.__table__.columns} - {'id', 'workspace_id', 'version', 'created_at', 'deleted_at'}
    if set(values) - allowed:
        raise HTTPException(422, 'Недопустимые поля')
    if 'title' in values and not (values['title'] or '').strip():
        raise HTTPException(422, 'Название обязательно')
    validate_config(cls, values)
    if cls is Project and values.get('closed') is True and not obj.closed:
        from sqlalchemy import func
        count = db.scalar(select(func.count()).select_from(Task).where(Task.workspace_id == access.workspace_id, Task.project_id == obj.id, Task.deleted_at.is_(None), Task.status.in_(('todo', 'in_progress'))))
        if count and not confirm_close:
            raise HTTPException(409, {'message': 'Подтвердите закрытие проекта', 'open_count': count})
    if cls is Task:
        if values.get('due_at') is not None:
            raise HTTPException(422, 'Отдельный срок больше не поддерживается')
        if 'project_id' in values and obj.project_id and values['project_id'] and values['project_id'] != obj.project_id and not confirm_move:
            raise HTTPException(409, 'Подтвердите перенос задачи')
        if 'custom_values' in values:
            validate_custom_values(db, access, values['custom_values'], obj.custom_values)
        merged = {c.name: getattr(obj, c.name) for c in Task.__table__.columns}
        merged.update(values)
        for field in ('start_at', 'end_at', 'due_at'):
            if field not in values and merged.get(field) and merged[field].tzinfo is None:
                merged[field] = merged[field].replace(tzinfo=timezone.utc)
        validate_task(db, access, merged)
        if 'status' in values and values['status'] != obj.status:
            if (obj.status in ('todo', 'in_progress')) != (values['status'] in ('todo', 'in_progress')):
                lock_task_order(db, access).version += 1
            db.add(TaskEvent(workspace_id=access.workspace_id, task_id=obj.id, project_id=values.get('project_id', obj.project_id), event=values['status']))
    validate_config(cls, values)
    if cls is Board:
        from freetrack.boards import normalize_blocks, validate_card_references
        project_id = values.get('project_id', obj.project_id)
        if project_id:
            get_item(db, Project, project_id, access)
        if 'blocks' in values or 'project_id' in values:
            values['blocks'] = normalize_blocks(values.get('blocks', obj.blocks), obj.id)
            validate_config(cls, values)
            validate_card_references(db, access, values['blocks'], project_id, obj.blocks)
    if cls is Template and 'kind' in values and values['kind'] not in ('task', 'project'):
        raise HTTPException(422, 'Неверный тип шаблона')
    for name, value in values.items():
        setattr(obj, name, value)
    obj.version += 1
    if commit:
        db.commit()
    else:
        db.flush()
    return output(obj)


def delete_object(cls, item_id, db, access):
    if cls is Task:
        lock_task_order(db, access)
        obj = db.scalar(select(Task).where(Task.id == item_id, Task.workspace_id == access.workspace_id).with_for_update())
        if not obj:
            raise HTTPException(404, 'Задача не найдена')
        if obj.deleted_at is None:
            lock_task_order(db, access).version += 1
            from sqlalchemy import delete, or_
            obj.deleted_at = now()
            obj.version += 1
            db.add(TaskEvent(workspace_id=access.workspace_id, task_id=obj.id, project_id=obj.project_id, event='deleted'))
            db.execute(delete(TaskLink).where(TaskLink.workspace_id == access.workspace_id, or_(TaskLink.source_id == item_id, TaskLink.target_id == item_id)))
    else:
        obj = get_item(db, cls, item_id, access, lock=True)
        if cls is Project and db.scalar(select(Task.id).where(Task.project_id == item_id).limit(1)):
            raise HTTPException(409, 'Нельзя удалить проект с задачами; закройте его')
        if cls is Project and db.scalar(select(Board.id).where(Board.project_id == item_id).limit(1)):
            raise HTTPException(409, 'Нельзя удалить проект с досками')
        db.delete(obj)
    db.commit()
    return {'ok': True}


# Route registration retains one implementation of validation for REST and integrations.
def register_crud(path, cls, include_list=True):
    if include_list:
        def list_route(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0), db: Session = Depends(get_db), access: Access = Depends(require_access)):
            return list_objects(cls, db, access, limit, offset)
        router.add_api_route(path, list_route, methods=['GET'], name=f'list_{cls.__tablename__}')
    def create_route(payload: Payload, db: Session = Depends(get_db), access: Access = Depends(require_access), idempotency_key: str | None = Header(None, max_length=255)):
        return create_object(cls, payload, db, access, idempotency_key)
    def read_route(item_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
        return output(get_item(db, cls, item_id, access))
    def patch_route(item_id: str, payload: Payload, db: Session = Depends(get_db), access: Access = Depends(require_access)):
        return update_object(cls, item_id, payload, db, access)
    def delete_route(item_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
        return delete_object(cls, item_id, db, access)
    fields = {
        Task: ('title', 'description', 'status', 'project_id', 'type_id', 'priority_id', 'tags', 'start_at', 'end_at', 'due_at', 'version', 'recurrence', 'confirm_move', 'custom_values'),
        Project: ('title', 'description', 'goal', 'closed', 'version', 'confirm_close'),
        Board: ('title', 'project_id', 'blocks', 'version'),
        Template: ('title', 'kind', 'data', 'version'),
    }[cls]
    schema = create_model(cls.__name__ + 'Input', __config__=ConfigDict(extra='forbid'), **{name: (Payload.model_fields[name].annotation, Payload.model_fields[name]) for name in fields})
    create_route.__annotations__['payload'] = schema
    patch_route.__annotations__['payload'] = schema
    if cls is not Template:
        router.add_api_route(path, create_route, methods=['POST'], name=f'create_{cls.__tablename__}')
    router.add_api_route(path + '/{item_id}', read_route, methods=['GET'], name=f'read_{cls.__tablename__}')
    if cls is not Template:
        router.add_api_route(path + '/{item_id}', patch_route, methods=['PATCH'], name=f'patch_{cls.__tablename__}')
        router.add_api_route(path + '/{item_id}', delete_route, methods=['DELETE'], name=f'delete_{cls.__tablename__}')


for _path, _class in (('/tasks', Task), ('/projects', Project), ('/boards', Board), ('/templates', Template)):
    register_crud(_path, _class, _class is not Task)

class TaxonomyInput(BaseModel):
    kind: str
    name: str = Field(min_length=1, max_length=200)
    position: int = 0
    is_default: bool = False
    color: str | None = Field(default=None, pattern=r'^#[0-9a-fA-F]{6}$')


@router.get('/taxonomy')
def list_taxonomy(db: Session = Depends(get_db), access: Access = Depends(require_access)):
    default_type(db, access)
    db.commit()
    return list_objects(Taxonomy, db, access, 200, 0)


@router.post('/taxonomy')
def create_taxonomy(payload: TaxonomyInput, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    if payload.kind not in ('type', 'priority', 'tag') or not payload.name.strip():
        raise HTTPException(422, 'Неверный элемент справочника')
    if payload.is_default and payload.kind != 'type':
        raise HTTPException(422, 'По умолчанию может быть только тип')
    default_type(db, access)
    if payload.is_default:
        for item in db.scalars(select(Taxonomy).where(Taxonomy.workspace_id == access.workspace_id, Taxonomy.kind == 'type')):
            item.is_default = False
    import hashlib
    values = payload.model_dump()
    if payload.kind == 'tag' and not values['color']:
        values['color'] = TAG_COLORS[int(hashlib.sha256(new_id().encode()).hexdigest(), 16) % len(TAG_COLORS)]
    item = Taxonomy(id=new_id(), workspace_id=access.workspace_id, **values)
    db.add(item)
    db.commit()
    return output(item)


@router.patch('/taxonomy/{item_id}')
def update_taxonomy(item_id: str, payload: TaxonomyInput, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    item = get_item(db, Taxonomy, item_id, access, lock=True)
    if item.kind != payload.kind or not payload.name.strip() or (payload.is_default and item.kind != 'type'):
        raise HTTPException(422, 'Неверный элемент справочника')
    if item.is_default and not payload.is_default:
        raise HTTPException(422, 'Сначала выберите другой тип по умолчанию')
    if payload.is_default:
        for other in db.scalars(select(Taxonomy).where(Taxonomy.workspace_id == access.workspace_id, Taxonomy.kind == 'type')):
            other.is_default = False
    item.name, item.position, item.is_default = payload.name, payload.position, payload.is_default
    if payload.color is not None:
        item.color = payload.color
    db.commit()
    return output(item)


@router.delete('/taxonomy/{item_id}')
def delete_taxonomy(item_id: str, replacement_id: str | None = None, confirm: bool = False, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    item = get_item(db, Taxonomy, item_id, access, lock=True)
    tasks = db.scalars(select(Task).where(Task.workspace_id == access.workspace_id).with_for_update()).all()
    templates = db.scalars(select(Template).where(Template.workspace_id == access.workspace_id).with_for_update()).all()
    if item.kind == 'type':
        replacement = get_item(db, Taxonomy, replacement_id, access) if replacement_id else None
        if not replacement or replacement.kind != 'type' or replacement.id == item.id:
            raise HTTPException(409, 'Выберите другой тип')
        if item.is_default:
            replacement.is_default = True
        for task in tasks:
            if task.type_id == item.id:
                task.type_id = replacement.id
                task.version += 1
    else:
        used = any((t.priority_id == item.id if item.kind == 'priority' else item.id in t.tags) for t in tasks)
        used = used or any((t.data.get('priority_id') == item.id if item.kind == 'priority' else item.id in t.data.get('tags', [])) for t in templates)
        if used and not confirm:
            raise HTTPException(409, 'Подтвердите снятие используемого значения')
        for task in tasks:
            if item.kind == 'priority' and task.priority_id == item.id:
                task.priority_id = None
                task.version += 1
            if item.kind == 'tag' and item.id in task.tags:
                task.tags = [x for x in task.tags if x != item.id]
                task.version += 1
    for template in templates:
        data = dict(template.data)
        if item.kind == 'type' and data.get('type_id') == item.id:
            data['type_id'] = replacement.id
        elif item.kind == 'priority' and data.get('priority_id') == item.id:
            data['priority_id'] = None
        elif item.kind == 'tag' and item.id in data.get('tags', []):
            data['tags'] = [x for x in data['tags'] if x != item.id]
        if data != template.data:
            template.data = data
            template.version += 1
    db.delete(item)
    db.commit()
    return {'ok': True}


class LinkInput(BaseModel):
    source_id: str
    target_id: str
    kind: str


@router.get('/tasks/{item_id}/links')
def list_links(item_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    from sqlalchemy import or_
    get_item(db, Task, item_id, access)
    return {'items': [output(x) for x in db.scalars(select(TaskLink).where(TaskLink.workspace_id == access.workspace_id, or_(TaskLink.source_id == item_id, TaskLink.target_id == item_id)))]}


@router.post('/links')
def create_link(payload: LinkInput, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    if payload.kind not in ('parent', 'blocks', 'duplicate', 'related') or payload.source_id == payload.target_id:
        raise HTTPException(422, 'Недопустимая связь')
    if db.bind.dialect.name == 'postgresql':
        db.execute(text('SELECT pg_advisory_xact_lock(hashtext(:workspace))'), {'workspace': access.workspace_id})
    get_item(db, Task, payload.source_id, access)
    get_item(db, Task, payload.target_id, access)
    source, target = payload.source_id, payload.target_id
    if payload.kind in ('duplicate', 'related'):
        source, target = sorted((source, target))
    links = db.scalars(select(TaskLink).where(TaskLink.workspace_id == access.workspace_id, TaskLink.kind == payload.kind)).all()
    if any(x.source_id == source and x.target_id == target for x in links):
        raise HTTPException(409, 'Связь уже существует')
    if payload.kind == 'parent' and any(x.target_id == target for x in links):
        raise HTTPException(409, 'У задачи уже есть родитель')
    if payload.kind in ('parent', 'blocks'):
        pending, seen = [target], set()
        while pending:
            current = pending.pop()
            if current == source:
                raise HTTPException(409, 'Связь создаёт цикл')
            if current not in seen:
                seen.add(current)
                pending.extend(x.target_id for x in links if x.source_id == current)
    link = TaskLink(id=new_id(), workspace_id=access.workspace_id, source_id=source, target_id=target, kind=payload.kind)
    db.add(link)
    db.commit()
    return output(link)


@router.delete('/links/{item_id}')
def delete_link(item_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    db.delete(get_item(db, TaskLink, item_id, access))
    db.commit()
    return {'ok': True}

@router.get('/projects/{item_id}/open-count')
def project_open_count(item_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    from sqlalchemy import func
    get_item(db, Project, item_id, access)
    count = db.scalar(select(func.count()).select_from(Task).where(Task.workspace_id == access.workspace_id, Task.project_id == item_id, Task.deleted_at.is_(None), Task.status.in_(('todo', 'in_progress'))))
    return {'open_count': count}
