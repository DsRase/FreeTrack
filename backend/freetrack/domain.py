"""Tasks, projects and workspace configuration."""
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, create_model
from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, or_, select, text
from sqlalchemy.orm import Mapped, Session, mapped_column

from freetrack.auth import Access, LoginLimit, require_access
from freetrack.db import Base, get_db, new_id

router = APIRouter()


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
    due_at: datetime | None = None
    version: int | None = None
    blocks: list[dict] | None = None
    kind: str | None = None
    data: dict | None = None
    recurrence: dict | None = None
    confirm_close: bool | None = None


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


@router.get('/tasks')
def list_tasks(q: str = '', status: str | None = None, project_id: str | None = None, type_id: str | None = None, priority_id: str | None = None, tag_id: str | None = None, overdue: bool | None = None, scheduled: bool | None = None, from_at: datetime | None = None, to_at: datetime | None = None, limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0), cursor: str | None = None, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    from sqlalchemy import func
    from freetrack.schedule import Series
    stmt = task_query(access, q, project_id, type_id, priority_id, tag_id)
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
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    if cursor:
        anchor = get_item(db, Task, cursor, access)
        stmt = stmt.where(or_(Task.created_at > anchor.created_at, (Task.created_at == anchor.created_at) & (Task.id > anchor.id)))
    rows = db.scalars(stmt.order_by(Task.created_at, Task.id).offset(offset if not cursor else 0).limit(limit + 1)).all()
    rows = rows[:limit + 1]
    series_tasks = set(db.scalars(select(Series.task_id).where(Series.workspace_id == access.workspace_id, Series.task_id.in_([x.id for x in rows[:limit]]))))
    items = []
    for task in rows[:limit]:
        item = output(task)
        item['series'] = task.id in series_tasks
        item['scheduled'] = bool(task.start_at or item['series'])
        items.append(item)
    return {'items': items, 'total': total, 'limit': limit, 'offset': offset, 'next_cursor': rows[limit - 1].id if len(rows) > limit else None}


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
        blocks = values['blocks']
        if not isinstance(blocks, list) or len(blocks) > 100:
            raise HTTPException(422, 'Неверный список блоков')
        for block in blocks:
            if not isinstance(block, dict) or set(block) - {'kind', 'title', 'text', 'columns', 'sort'} or block.get('kind') not in ('kanban', 'table', 'text'):
                raise HTTPException(422, 'Неверный блок доски')
            if any(not isinstance(block[key], str) for key in ('title', 'text') if key in block):
                raise HTTPException(422, 'Неверное содержимое блока')
            fields = {'title', 'status', 'project', 'start_at', 'due_at'}
            if 'columns' in block and (not isinstance(block['columns'], list) or not block['columns'] or any(not isinstance(x, str) or x not in fields for x in block['columns']) or len(set(block['columns'])) != len(block['columns'])):
                raise HTTPException(422, 'Неверные столбцы таблицы')
            if 'sort' in block and (not isinstance(block['sort'], dict) or set(block['sort']) != {'field', 'direction'} or not isinstance(block['sort']['field'], str) or block['sort']['field'] not in fields or block['sort']['direction'] not in ('asc', 'desc')):
                raise HTTPException(422, 'Неверная сортировка таблицы')
            if block['kind'] != 'table' and ('columns' in block or 'sort' in block):
                raise HTTPException(422, 'Настройки таблицы допустимы только для таблицы')
    if cls is Template and 'data' in values:
        data = values['data']
        allowed = {'title', 'description', 'goal', 'project_id', 'type_id', 'priority_id', 'tags', 'recurrence'}
        if not isinstance(data, dict) or set(data) - allowed:
            raise HTTPException(422, 'Неверные данные шаблона')


def create_object(cls, payload, db, access, key=None):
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
    validate_config(cls, values)
    if cls is Task:
        values.setdefault('status', 'todo')
        values['type_id'] = values.get('type_id') or default_type(db, access)
        values.setdefault('tags', [])
        validate_task(db, access, values)
    validate_config(cls, values)
    if cls is Board and values.get('project_id'):
        get_item(db, Project, values['project_id'], access)
    if cls is Template and values.get('kind') not in ('task', 'project'):
        raise HTTPException(422, 'Тип шаблона должен быть task или project')
    allowed = {c.name for c in cls.__table__.columns} - {'id', 'workspace_id', 'version', 'created_at', 'deleted_at'}
    if set(values) - allowed:
        raise HTTPException(422, 'Недопустимые поля')
    obj = cls(id=new_id(), workspace_id=access.workspace_id, **values)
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
    db.commit()
    return result


def update_object(cls, item_id, payload, db, access):
    obj = get_item(db, cls, item_id, access, lock=True)
    values = payload.model_dump(exclude_unset=True)
    version = values.pop('version', None)
    confirm_close = values.pop('confirm_close', False)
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
        merged = {c.name: getattr(obj, c.name) for c in Task.__table__.columns}
        merged.update(values)
        for field in ('start_at', 'end_at', 'due_at'):
            if field not in values and merged.get(field) and merged[field].tzinfo is None:
                merged[field] = merged[field].replace(tzinfo=timezone.utc)
        validate_task(db, access, merged)
        if 'status' in values and values['status'] != obj.status:
            db.add(TaskEvent(workspace_id=access.workspace_id, task_id=obj.id, project_id=values.get('project_id', obj.project_id), event=values['status']))
    validate_config(cls, values)
    if cls is Board and values.get('project_id'):
        get_item(db, Project, values['project_id'], access)
    if cls is Template and 'kind' in values and values['kind'] not in ('task', 'project'):
        raise HTTPException(422, 'Неверный тип шаблона')
    for name, value in values.items():
        setattr(obj, name, value)
    obj.version += 1
    db.commit()
    return output(obj)


def delete_object(cls, item_id, db, access):
    if cls is Task:
        obj = db.scalar(select(Task).where(Task.id == item_id, Task.workspace_id == access.workspace_id).with_for_update())
        if not obj:
            raise HTTPException(404, 'Задача не найдена')
        if obj.deleted_at is None:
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
        Task: ('title', 'description', 'status', 'project_id', 'type_id', 'priority_id', 'tags', 'start_at', 'end_at', 'due_at', 'version', 'recurrence'),
        Project: ('title', 'description', 'goal', 'closed', 'version', 'confirm_close'),
        Board: ('title', 'project_id', 'blocks', 'version'),
        Template: ('title', 'kind', 'data', 'version'),
    }[cls]
    schema = create_model(cls.__name__ + 'Input', __config__=ConfigDict(extra='forbid'), **{name: (Payload.model_fields[name].annotation, Payload.model_fields[name]) for name in fields})
    create_route.__annotations__['payload'] = schema
    patch_route.__annotations__['payload'] = schema
    router.add_api_route(path, create_route, methods=['POST'], name=f'create_{cls.__tablename__}')
    router.add_api_route(path + '/{item_id}', read_route, methods=['GET'], name=f'read_{cls.__tablename__}')
    router.add_api_route(path + '/{item_id}', patch_route, methods=['PATCH'], name=f'patch_{cls.__tablename__}')
    router.add_api_route(path + '/{item_id}', delete_route, methods=['DELETE'], name=f'delete_{cls.__tablename__}')


for _path, _class in (('/tasks', Task), ('/projects', Project), ('/boards', Board), ('/templates', Template)):
    register_crud(_path, _class, _class is not Task)

class TaxonomyInput(BaseModel):
    kind: str
    name: str = Field(min_length=1, max_length=200)
    position: int = 0
    is_default: bool = False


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
    item = Taxonomy(id=new_id(), workspace_id=access.workspace_id, **payload.model_dump())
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
