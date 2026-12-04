"""Owner, sessions, tokens and settings."""
from alembic import op
import sqlalchemy as sa

revision = "0001_foundation"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("owners", sa.Column("id", sa.String(36), primary_key=True), sa.Column("singleton", sa.Integer, nullable=False, unique=True), sa.Column("workspace_id", sa.String(36), nullable=False, unique=True), sa.Column("password_hash", sa.String(255), nullable=False), sa.Column("language", sa.String(2), nullable=False), sa.Column("timezone", sa.String(100), nullable=False), sa.Column("theme", sa.String(36), nullable=False), sa.CheckConstraint("singleton = 1", name="single_owner"))
    op.create_table("sessions", sa.Column("id_hash", sa.String(64), primary_key=True), sa.Column("csrf_token", sa.String(64), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False))
    op.create_table("login_limit", sa.Column("id", sa.Integer, primary_key=True), sa.Column("attempts", sa.Integer, nullable=False), sa.Column("window_start", sa.DateTime(timezone=True), nullable=False))
    op.execute("INSERT INTO login_limit (id, attempts, window_start) VALUES (1, 0, '2000-01-01 00:00:00')")
    op.create_table("themes", sa.Column("id", sa.String(36), primary_key=True), sa.Column("name", sa.String(100), nullable=False), sa.Column("background", sa.String(7), nullable=False), sa.Column("surface", sa.String(7), nullable=False), sa.Column("text", sa.String(7), nullable=False), sa.Column("accent", sa.String(7), nullable=False))
    op.create_table("access_tokens", sa.Column("id", sa.String(36), primary_key=True), sa.Column("name", sa.String(100), nullable=False), sa.Column("token_hash", sa.String(64), nullable=False, unique=True), sa.Column("scope", sa.String(10), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False))


def downgrade():
    op.drop_table("access_tokens")
    op.drop_table("themes")
    op.drop_table("login_limit")
    op.drop_table("sessions")
    op.drop_table("owners")
