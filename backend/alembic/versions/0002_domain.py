"""Task and project domain (frozen initial schema)."""
from alembic import op
import sqlalchemy as sa

revision = '0002_domain'
down_revision = '0001_foundation'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('projects', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('title', sa.String(500), nullable=False), sa.Column('description', sa.Text, nullable=False), sa.Column('goal', sa.Text, nullable=False), sa.Column('closed', sa.Boolean, nullable=False), sa.Column('version', sa.Integer, nullable=False))
    op.create_table('taxonomy', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('kind', sa.String(20), nullable=False), sa.Column('name', sa.String(200), nullable=False), sa.Column('position', sa.Integer, nullable=False), sa.Column('is_default', sa.Boolean, nullable=False))
    op.create_table('tasks', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('title', sa.String(500), nullable=False), sa.Column('description', sa.Text, nullable=False), sa.Column('status', sa.String(20), nullable=False), sa.Column('project_id', sa.String(36), sa.ForeignKey('projects.id')), sa.Column('type_id', sa.String(36), sa.ForeignKey('taxonomy.id'), nullable=False), sa.Column('priority_id', sa.String(36), sa.ForeignKey('taxonomy.id')), sa.Column('tags', sa.JSON, nullable=False), sa.Column('start_at', sa.DateTime(timezone=True)), sa.Column('end_at', sa.DateTime(timezone=True)), sa.Column('due_at', sa.DateTime(timezone=True)), sa.Column('created_at', sa.DateTime(timezone=True), nullable=False), sa.Column('deleted_at', sa.DateTime(timezone=True)), sa.Column('version', sa.Integer, nullable=False))
    op.create_table('task_events', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('task_id', sa.String(36), nullable=False), sa.Column('project_id', sa.String(36)), sa.Column('event', sa.String(30), nullable=False), sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    op.create_table('task_links', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('source_id', sa.String(36), sa.ForeignKey('tasks.id'), nullable=False), sa.Column('target_id', sa.String(36), sa.ForeignKey('tasks.id'), nullable=False), sa.Column('kind', sa.String(20), nullable=False))
    op.create_table('boards', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('title', sa.String(500), nullable=False), sa.Column('project_id', sa.String(36), sa.ForeignKey('projects.id')), sa.Column('blocks', sa.JSON, nullable=False), sa.Column('version', sa.Integer, nullable=False))
    op.create_table('templates', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('title', sa.String(500), nullable=False), sa.Column('kind', sa.String(20), nullable=False), sa.Column('data', sa.JSON, nullable=False), sa.Column('version', sa.Integer, nullable=False))
    op.create_table('idempotency_keys', sa.Column('key', sa.String(255), primary_key=True), sa.Column('workspace_id', sa.String(36), primary_key=True), sa.Column('path', sa.String(100), primary_key=True), sa.Column('response', sa.JSON, nullable=False), sa.Column('request', sa.JSON, nullable=False), sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    for table, columns in {'projects': ('workspace_id',), 'taxonomy': ('workspace_id',), 'tasks': ('workspace_id', 'status', 'project_id', 'created_at'), 'task_events': ('workspace_id', 'task_id'), 'task_links': ('workspace_id', 'source_id', 'target_id'), 'boards': ('workspace_id',), 'templates': ('workspace_id',)}.items():
        for column in columns:
            op.create_index(f'ix_{table}_{column}', table, [column])


def downgrade():
    for table in ('idempotency_keys', 'templates', 'boards', 'task_links', 'task_events', 'tasks', 'taxonomy', 'projects'):
        op.drop_table(table)
