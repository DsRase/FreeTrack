"""Recurring schedules (frozen initial schema)."""
from alembic import op
import sqlalchemy as sa

revision = '0003_schedule'
down_revision = '0002_domain'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('schedule_series', sa.Column('id', sa.String(36), primary_key=True), sa.Column('workspace_id', sa.String(36), nullable=False), sa.Column('task_id', sa.String(36), sa.ForeignKey('tasks.id'), nullable=False), sa.Column('rule', sa.JSON, nullable=False), sa.Column('stop_before', sa.Date))
    op.create_index('ix_schedule_series_workspace_id', 'schedule_series', ['workspace_id'])
    op.create_index('ix_schedule_series_task_id', 'schedule_series', ['task_id'])
    op.create_table('schedule_exceptions', sa.Column('id', sa.String(36), primary_key=True), sa.Column('series_id', sa.String(36), sa.ForeignKey('schedule_series.id'), nullable=False), sa.Column('occurrence_date', sa.Date, nullable=False), sa.Column('start_at', sa.DateTime(timezone=True)), sa.Column('end_at', sa.DateTime(timezone=True)), sa.Column('status', sa.String(20)), sa.Column('cancelled', sa.Boolean, nullable=False), sa.UniqueConstraint('series_id', 'occurrence_date'))
    op.create_index('ix_schedule_exceptions_series_id', 'schedule_exceptions', ['series_id'])


def downgrade():
    op.drop_table('schedule_exceptions')
    op.drop_table('schedule_series')
