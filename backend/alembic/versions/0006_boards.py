"""Preserve old board blocks while assigning stable layout and columns."""
import json
from alembic import op
import sqlalchemy as sa
from uuid import uuid5, NAMESPACE_URL

revision = '0006_boards'
down_revision = '0005_single_owner'
branch_labels = None
depends_on = None


def upgrade_blocks(blocks, board_id):
    result = []
    for i, original in enumerate(blocks or []):
        block = dict(original)
        block.setdefault('id', str(uuid5(NAMESPACE_URL, f'freetrack:{board_id}:{i}')))
        for key, value in (('x', 0), ('y', i * 4), ('w', 6), ('h', 4)):
            block.setdefault(key, value)
        if block.get('kind') == 'kanban':
            block.setdefault('kanban_columns', [{'id': status, 'title': label, 'status': status, 'cards': []} for status, label in zip(('todo', 'in_progress', 'done', 'skipped'), ('К выполнению', 'В работе', 'Готово', 'Пропущено'))])
        result.append(block)
    return result


def upgrade():
    conn = op.get_bind()
    boards = sa.table('boards', sa.column('id', sa.String), sa.column('blocks', sa.JSON))
    for row in conn.execute(sa.select(boards.c.id, boards.c.blocks)):
        blocks = json.loads(row.blocks) if isinstance(row.blocks, str) else row.blocks
        conn.execute(boards.update().where(boards.c.id == row.id).values(blocks=upgrade_blocks(blocks, row.id)))


def downgrade():
    pass
