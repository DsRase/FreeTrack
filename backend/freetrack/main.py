import asyncio
import contextlib
import os
from contextlib import asynccontextmanager
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from . import auth, settings
from .db import engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    async def clean_periodically():
        from .attachments import cleanup
        while True:
            try:
                await asyncio.to_thread(cleanup)
            except Exception:
                pass
            await asyncio.sleep(900)

    worker = asyncio.create_task(clean_periodically())
    try:
        yield
    finally:
        worker.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await worker


app = FastAPI(title="FreeTrack", openapi_url=None, docs_url=None, redoc_url=None, lifespan=lifespan)
origin = os.getenv("DEV_ORIGIN")
if origin:
    app.add_middleware(CORSMiddleware, allow_origins=[origin], allow_credentials=True, allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type", "X-CSRF-Token", "If-Match", "Idempotency-Key"])


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": [{"loc": e["loc"], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]})


@app.middleware("http")
async def server_error(request: Request, call_next):
    try:
        return await call_next(request)
    except Exception:
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})


def prohibit_token_deletion(request: Request, access: auth.Access = Depends(auth.require_access)):
    if request.method == "DELETE" and access.kind != "session":
        raise HTTPException(403, "Owner session required")


@app.get("/health/live", include_in_schema=False)
def live():
    return {"status": "ok"}


@app.get("/health/ready", include_in_schema=False)
def ready():
    try:
        config = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
        config.set_main_option("script_location", str(Path(__file__).resolve().parent.parent / "alembic"))
        expected = set(ScriptDirectory.from_config(config).get_heads())
        with engine.connect() as conn:
            actual = set(conn.execute(text("SELECT version_num FROM alembic_version")).scalars())
        if actual != expected:
            raise ValueError("Schema not current")
    except Exception:
        raise HTTPException(503, "Not ready")
    return {"status": "ok"}


@app.get("/api/v1/openapi.json", include_in_schema=False)
def openapi(access: auth.Access = Depends(auth.require_access)):
    return app.openapi()


@app.get("/api/v1/docs", include_in_schema=False)
def docs(access: auth.Access = Depends(auth.require_access)):
    return HTMLResponse('<h1>FreeTrack API</h1><p><a href="/api/v1/openapi.json">OpenAPI JSON</a></p><p>Bearer tokens can be used to call /api/v1/tasks; use limit and cursor for pagination. Idempotency keys expire after 24 hours.</p>')


app.include_router(auth.router)
app.include_router(settings.router, dependencies=[Depends(prohibit_token_deletion)])
try:
    from .domain import router as domain_router
except ModuleNotFoundError as exc:
    if exc.name != "freetrack.domain":
        raise
else:
    app.include_router(domain_router, prefix="/api/v1", dependencies=[Depends(prohibit_token_deletion)])

from .schedule import router as schedule_router
app.include_router(schedule_router, dependencies=[Depends(prohibit_token_deletion)])

from .attachments import router as attachments_router
app.include_router(attachments_router, dependencies=[Depends(prohibit_token_deletion)])

from .boards import router as boards_router
app.include_router(boards_router, dependencies=[Depends(prohibit_token_deletion)])
