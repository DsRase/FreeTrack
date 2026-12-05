"""Preserve task order, tag colors, and owner preferences."""
from alembic import op
import sqlalchemy as sa

revision = '0005_single_owner'
down_revision = '0004_attachments'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('tasks', sa.Column('position', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('tasks', sa.Column('custom_values', sa.JSON(), nullable=False, server_default='{}'))
    op.add_column('taxonomy', sa.Column('color', sa.String(7), nullable=True))
    op.create_table('task_order', sa.Column('workspace_id', sa.String(36), primary_key=True), sa.Column('version', sa.Integer, nullable=False))
    op.create_table('custom_fields', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False, index=True), sa.Column('name', sa.String(200), nullable=False), sa.Column('kind', sa.String(20), nullable=False), sa.Column('options', sa.JSON, nullable=False), sa.Column('allowed_ids', sa.JSON, nullable=False))
    connection = op.get_bind()
    rows = connection.execute(sa.text('SELECT id, workspace_id FROM tasks ORDER BY workspace_id, created_at, id')).fetchall()
    for index, row in enumerate(rows, 1):
        connection.execute(sa.text('UPDATE tasks SET position=:position WHERE id=:id'), {'position': index, 'id': row.id})
    colors = ('#2563eb', '#7c3aed', '#be185d', '#b45309', '#047857', '#0e7490')
    tags = connection.execute(sa.text("SELECT id FROM taxonomy WHERE kind='tag' ORDER BY id")).fetchall()
    for index, row in enumerate(tags):
        connection.execute(sa.text('UPDATE taxonomy SET color=:color WHERE id=:id'), {'color': colors[index % len(colors)], 'id': row.id})
    connection.execute(sa.text("UPDATE owners SET theme='system' WHERE theme NOT IN ('system','light','dark','sepia','solarized-light','solarized-dark','nord','dracula','gruvbox-dark','monokai','high-contrast')"))


def downgrade():
    op.drop_table('custom_fields')
    op.drop_table('task_order')
    op.drop_column('taxonomy', 'color')
    op.drop_column('tasks', 'custom_values')
    op.drop_column('tasks', 'position')
