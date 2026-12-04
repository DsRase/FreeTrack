FROM ghcr.io/astral-sh/uv:0.9.18 AS uv
FROM python:3.12-slim
COPY --from=uv /uv /usr/local/bin/uv
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
COPY backend/freetrack ./freetrack
RUN uv sync --locked --no-dev && useradd --system --uid 10001 --no-create-home app
COPY ops/wait-s3.py backend/alembic.ini ./
COPY backend/alembic ./alembic
USER 10001:10001
ENV PATH=/app/.venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
CMD ["sh", "-c", "alembic upgrade head && python wait-s3.py && exec uvicorn freetrack.main:app --host 0.0.0.0 --port 8000 --no-proxy-headers --no-access-log"]
