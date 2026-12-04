from alembic import context
from sqlalchemy import pool
from freetrack.db import Base, DATABASE_URL
from freetrack import auth, settings  # noqa: F401

# Domain models are registered when their module is available.
try:
    from freetrack import domain  # noqa: F401
except ImportError as exc:
    if exc.name != "freetrack.domain":
        raise

from freetrack import schedule, attachments  # noqa: F401

config = context.config
config.set_main_option("sqlalchemy.url", DATABASE_URL.replace("%", "%%"))
target_metadata = Base.metadata

if context.is_offline_mode():
    context.configure(url=DATABASE_URL, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    from sqlalchemy import engine_from_config
    connectable = engine_from_config(config.get_section(config.config_ini_section), prefix="sqlalchemy.", poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()
