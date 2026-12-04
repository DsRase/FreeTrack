"""Private task attachments (frozen initial schema)."""
from alembic import op
import sqlalchemy as sa

revision = '0004_attachments'
down_revision = '0003_schedule'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('attachments', sa.Column('id', sa.String(36), primary_key=True), sa.Column('task_id', sa.String(36), sa.ForeignKey('tasks.id'), nullable=False), sa.Column('name', sa.String(255), nullable=False), sa.Column('content_type', sa.String(32), nullable=False), sa.Column('size', sa.Integer, nullable=False), sa.Column('state', sa.String(10), nullable=False), sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_attachments_task_id', 'attachments', ['task_id'])
    op.create_index('ix_attachments_state', 'attachments', ['state'])


def downgrade():
    op.drop_table('attachments')
