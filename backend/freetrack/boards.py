"""Board geometry and atomic kanban operations."""
from copy import deepcopy
from datetime import timedelta, timezone
from uuid import uuid5, NAMESPACE_URL

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .auth import Access, require_access
from .db import get_db
from .domain import Board, Idempotency, Payload, Task, create_object, get_item, lock_task_order, now, output, update_object

router = APIRouter(prefix='/api/v1')
STATUSES = ('todo', 'in_progress', 'done', 'skipped')
LABELS = ('К выполнению', 'В работе', 'Готово', 'Пропущено')


def normalize_blocks(blocks, board_id):
    result = []
    occupied = []
    for block in blocks or []:
        if isinstance(block, dict) and all(type(block.get(k)) is int for k in ('x', 'y', 'w', 'h')):
            occupied.append((block['x'], block['y'], block['w'], block['h']))
    for i, original in enumerate(blocks or []):
        block = deepcopy(original)
        block.setdefault('id', str(uuid5(NAMESPACE_URL, f'freetrack:{board_id}:{i}')))
        if not any(k in block for k in ('x', 'y', 'w', 'h')):
            y = 0
            while any(0 < x + w and 6 > x and y < top + h and y + 4 > top for x, top, w, h in occupied):
                y += 1
            block.update(x=0, y=y, w=6, h=4)
            occupied.append((0, y, 6, 4))
        if block.get('kind') == 'kanban':
            block.setdefault('kanban_columns', [{'id': status, 'title': label, 'status': status, 'cards': []} for status, label in zip(STATUSES, LABELS)])
        result.append(block)
    return result


def validate_blocks(blocks):
    if not isinstance(blocks, list) or len(blocks) > 100:
        raise HTTPException(422, 'Неверный список блоков')
    if any(not isinstance(b, dict) for b in blocks):
        raise HTTPException(422, 'Неверный блок доски')
    blocks = normalize_blocks(blocks, 'validation')
    occupied, ids = set(), set()
    for b in blocks:
        if not isinstance(b, dict) or set(b) - {'id', 'kind', 'title', 'text', 'columns', 'sort', 'x', 'y', 'w', 'h', 'cells', 'kanban_columns'} or b.get('kind') not in ('kanban', 'table', 'text'):
            raise HTTPException(422, 'Неверный блок доски')
        if not isinstance(b.get('id'), str) or not b['id'] or len(b['id']) > 36 or b['id'] in ids:
            raise HTTPException(422, 'Неверный идентификатор блока')
        ids.add(b['id'])
        if any(not isinstance(b.get(k), int) or isinstance(b[k], bool) for k in ('x', 'y', 'w', 'h')) or b['x'] < 0 or b['y'] < 0 or b['w'] < 1 or b['h'] < 1 or b['x'] + b['w'] > 12 or b['y'] + b['h'] > 1000:
            raise HTTPException(422, 'Неверная геометрия блока')
        cells = {(x, y) for x in range(b['x'], b['x'] + b['w']) for y in range(b['y'], b['y'] + b['h'])}
        if occupied & cells:
            raise HTTPException(422, 'Блоки пересекаются')
        occupied |= cells
        if any(not isinstance(b[k], str) for k in ('title', 'text') if k in b):
            raise HTTPException(422, 'Неверное содержимое блока')
        if 'cells' in b and (b['kind'] != 'table' or not isinstance(b['cells'], list) or not b['cells'] or len(b['cells']) > 100 or any(not isinstance(row, list) or not row or len(row) > 50 or len(row) != len(b['cells'][0]) or any(not isinstance(v, str) for v in row) for row in b['cells'])):
            raise HTTPException(422, 'Неверная таблица')
        if 'columns' in b and (b['kind'] != 'table' or not isinstance(b['columns'], list) or not b['columns'] or any(x not in ('title', 'status', 'project', 'start_at', 'due_at') for x in b['columns']) or len(set(b['columns'])) != len(b['columns'])):
            raise HTTPException(422, 'Неверные столбцы таблицы')
        if 'sort' in b and (b['kind'] != 'table' or not isinstance(b['sort'], dict) or set(b['sort']) != {'field', 'direction'} or b['sort'].get('field') not in ('title', 'status', 'project', 'start_at', 'due_at') or b['sort'].get('direction') not in ('asc', 'desc')):
            raise HTTPException(422, 'Неверная сортировка')
        if b['kind'] == 'kanban':
            columns = b.get('kanban_columns')
            if not isinstance(columns, list) or not columns or len(columns) > 50:
                raise HTTPException(422, 'Неверные колонки')
            col_ids, statuses, cards = set(), set(), set()
            for col in columns:
                if not isinstance(col, dict) or set(col) != {'id', 'title', 'status', 'cards'} or not isinstance(col['id'], str) or not col['id'] or len(col['id']) > 36 or col['id'] in col_ids or not isinstance(col['title'], str) or not col['title'].strip() or col['status'] not in (*STATUSES, None) or not isinstance(col['cards'], list) or any(not isinstance(c, str) for c in col['cards']) or cards.intersection(col['cards']) or len(set(col['cards'])) != len(col['cards']):
                    raise HTTPException(422, 'Неверная колонка')
                if col['status'] is not None and col['status'] in statuses:
                    raise HTTPException(422, 'Статус уже используется')
                col_ids.add(col['id']); statuses.add(col['status']); cards.update(col['cards'])
        elif 'kanban_columns' in b:
            raise HTTPException(422, 'Неверные колонки')


def validate_card_references(db, access, blocks, project_id, previous_blocks=()):
    previous = {card for block in previous_blocks if isinstance(block, dict)
                for column in block.get('kanban_columns', []) for card in column.get('cards', [])}
    requested = {card for block in blocks for column in block.get('kanban_columns', []) for card in column['cards']}
    if not requested:
        return
    stmt = select(Task.id).where(Task.workspace_id == access.workspace_id, Task.deleted_at.is_(None), Task.id.in_(requested))
    if project_id:
        stmt = stmt.where(Task.project_id == project_id)
    valid = set(db.scalars(stmt))
    if requested - valid - previous:
        raise HTTPException(422, 'Карточка недоступна на этой доске')
    for block in blocks:
        for column in block.get('kanban_columns', []):
            column['cards'] = [card for card in column['cards'] if card in valid]


class CardCreate(BaseModel):
    model_config = ConfigDict(extra='forbid')
    version: int
    column_id: str
    task: Payload


class CardMove(BaseModel):
    model_config = ConfigDict(extra='forbid')
    version: int
    task_version: int
    column_id: str
    anchor_id: str | None = None
    placement: str = 'after'


def locked_board(db, access, board_id, version, block_id, column_id):
    board = get_item(db, Board, board_id, access, lock=True)
    if board.version != version:
        raise HTTPException(409, 'Версия доски изменилась; обновите данные')
    blocks = normalize_blocks(board.blocks, board.id)
    block = next ( (b for b in blocks if b['id'] == block_id and b['kind'] == 'kanban'), None)
    column = next((c for c in block['kanban_columns'] if c['id'] == column_id), None) if block else None
    if not column:
        raise HTTPException(404, 'Колонка не найдена')
    return board, blocks, block, column


@router.post('/boards/{board_id}/blocks/{block_id}/cards')
def create_card(board_id: str, block_id: str, payload: CardCreate, idempotency_key: str = Header(..., min_length=1, max_length=255), db: Session = Depends(get_db), access: Access = Depends(require_access)):
    path = f'board-card:{board_id}:{block_id}'
    request = payload.model_dump(mode='json')
    if db.bind.dialect.name == 'postgresql':
        db.execute(text('SELECT pg_advisory_xact_lock(hashtext(:key))'), {'key': access.workspace_id + path + idempotency_key})
    previous = db.get(Idempotency, (idempotency_key, access.workspace_id, path))
    if previous and (previous.created_at.replace(tzinfo=timezone.utc) if previous.created_at.tzinfo is None else previous.created_at) <= now() - timedelta(hours=24):
        db.delete(previous); db.flush(); previous = None
    if previous:
        if previous.request != request:
            raise HTTPException(409, 'Ключ уже использован для другого запроса')
        return previous.response
    lock_task_order(db, access)
    board, blocks, block, column = locked_board(db, access, board_id, payload.version, block_id, payload.column_id)
    values = payload.task.model_dump(exclude_unset=True)
    if board.project_id:
        if values.get('project_id') not in (None, board.project_id):
            raise HTTPException(422, 'Задача должна принадлежать проекту доски')
        values['project_id'] = board.project_id
    if column['status']:
        values['status'] = column['status']
    task = create_object(Task, Payload(**values), db, access, commit=False)
    column['cards'].append(task['id'])
    board.blocks = blocks; board.version += 1
    result = jsonable_encoder({'board': output(board), 'task': task})
    db.add(Idempotency(key=idempotency_key, workspace_id=access.workspace_id, path=path, request=request, response=result))
    db.commit()
    return result


@router.patch('/boards/{board_id}/blocks/{block_id}/cards/{task_id}')
def move_card(board_id: str, block_id: str, task_id: str, payload: CardMove, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    lock_task_order(db, access)
    board, blocks, block, column = locked_board(db, access, board_id, payload.version, block_id, payload.column_id)
    task = get_item(db, Task, task_id, access, lock=True)
    if task.version != payload.task_version:
        raise HTTPException(409, 'Версия задачи изменилась; обновите данные')
    if board.project_id and task.project_id != board.project_id:
        raise HTTPException(422, 'Задача вне проекта доски')
    if payload.placement not in ('before', 'after') or payload.anchor_id == task_id:
        raise HTTPException(422, 'Неверная позиция')
    stmt = select(Task).where(Task.workspace_id == access.workspace_id, Task.deleted_at.is_(None)).order_by(Task.position, Task.id)
    if board.project_id:
        stmt = stmt.where(Task.project_id == board.project_id)
    tasks = {item.id: item for item in db.scalars(stmt)}
    assigned = set()
    for c in block['kanban_columns']:
        c['cards'] = [item for item in c['cards'] if item in tasks and (c['status'] is None or tasks[item].status == c['status'])]
        assigned.update(c['cards'])
    for existing in tasks.values():
        if existing.id not in assigned:
            default_column = next((c for c in block['kanban_columns'] if c['status'] == existing.status), None)
            if default_column:
                default_column['cards'].append(existing.id)
    for c in block['kanban_columns']:
        c['cards'] = [item for item in c['cards'] if item != task_id]
    if payload.anchor_id:
        if payload.anchor_id not in column['cards']:
            raise HTTPException(409, 'Карточка для размещения не найдена')
        index = column['cards'].index(payload.anchor_id) + (payload.placement == 'after')
        column['cards'].insert(index, task_id)
    else:
        column['cards'].append(task_id)
    if column['status'] and task.status != column['status']:
        task_result = update_object(Task, task_id, Payload(version=task.version, status=column['status']), db, access, commit=False)
    else:
        task_result = output(task)
    board.blocks = blocks; board.version += 1
    db.commit()
    return {'board': output(board), 'task': task_result}
