"""Private image attachments and retryable object cleanup."""
import io
import os
import struct
import warnings
from datetime import datetime, timedelta, timezone

import boto3
from botocore.config import Config
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import DateTime, ForeignKey, Integer, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .auth import Access, require_access
from .db import Base, SessionLocal, get_db, new_id
from .domain import Task, get_item

router = APIRouter(prefix='/api/v1', tags=['attachments'])
MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 25_000_000
FORMATS = {'JPEG': 'image/jpeg', 'PNG': 'image/png', 'WEBP': 'image/webp'}


class Attachment(Base):
    __tablename__ = 'attachments'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    task_id: Mapped[str] = mapped_column(ForeignKey('tasks.id'), index=True)
    name: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(32))
    size: Mapped[int] = mapped_column(Integer)
    state: Mapped[str] = mapped_column(String(10), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


def s3():
    def secret(name):
        with open(os.environ[name], encoding='utf-8') as f:
            return f.read().strip()
    return boto3.client('s3', endpoint_url=os.getenv('S3_ENDPOINT_URL'), region_name=os.environ['S3_REGION'],
                        aws_access_key_id=secret('S3_ACCESS_KEY_ID_FILE'),
                        aws_secret_access_key=secret('S3_SECRET_ACCESS_KEY_FILE'),
                        config=Config(connect_timeout=5, read_timeout=30, retries={'max_attempts': 2}))


def image_bytes(data):
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as image:
                fmt = image.format
                if fmt not in FORMATS or image.width * image.height > MAX_PIXELS:
                    raise ValueError('unsupported image')
                image.load()
                try:
                    image = ImageOps.exif_transpose(image)
                except (SyntaxError, ValueError, OSError, TypeError, struct.error):
                    pass
                image = image.convert("RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB")
                clean = Image.frombytes(image.mode, image.size, image.tobytes())
                result = io.BytesIO()
                clean.save(result, format=fmt)
                return result.getvalue(), FORMATS[fmt]
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise HTTPException(422, 'Допустимы изображения JPEG, PNG и WebP до 25 Мп')


def metadata(item):
    return {key: getattr(item, key) for key in ('id', 'name', 'content_type', 'size')}


def cleanup():
    """Retry removal of tombstones and abandoned uploads; safe to run periodically."""
    with SessionLocal() as db:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=1)
        ids = db.scalars(select(Attachment.id).join(Task, Attachment.task_id == Task.id).where((Attachment.state == 'deleted') | ((Attachment.state == 'pending') & (Attachment.created_at < cutoff)) | ((Attachment.state == 'ready') & Task.deleted_at.is_not(None)))).all()
        for item_id in ids:
            task_id = db.scalar(select(Attachment.task_id).where(Attachment.id == item_id))
            task = db.scalar(select(Task).where(Task.id == task_id).with_for_update())
            item = db.scalar(select(Attachment).where(Attachment.id == item_id).with_for_update())
            if not item or not task or (item.state != 'deleted' and not (item.state == 'ready' and task.deleted_at is not None) and (item.state != 'pending' or item.created_at.replace(tzinfo=timezone.utc) >= cutoff)):
                db.rollback()
                continue
            try:
                s3().delete_object(Bucket=os.environ['S3_BUCKET'], Key=item.id)
                db.delete(item)
                db.commit()
            except Exception:
                db.rollback()


@router.get('/tasks/{task_id}/attachments')
def list_attachments(task_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    get_item(db, Task, task_id, access)
    items = db.scalars(select(Attachment).where(Attachment.task_id == task_id, Attachment.state == 'ready').order_by(Attachment.created_at, Attachment.id)).all()
    return {'items': [metadata(item) for item in items]}


@router.post('/tasks/{task_id}/attachments', status_code=201)
def upload_attachment(task_id: str, file: UploadFile = File(...), db: Session = Depends(get_db), access: Access = Depends(require_access)):
    get_item(db, Task, task_id, access)
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, 'Максимальный размер файла — 10 МБ')
    data, content_type = image_bytes(data)
    name = os.path.basename((file.filename or 'image').replace('\\', '/'))[:255] or 'image'
    item = Attachment(id=new_id(), task_id=task_id, name=name, content_type=content_type, size=len(data), state='pending')
    db.add(item)
    db.commit()
    try:
        get_item(db, Task, task_id, access, lock=True)
        item = db.scalar(select(Attachment).where(Attachment.id == item.id).with_for_update())
        if not item or item.state != 'pending':
            raise HTTPException(409, 'Загрузка отменена')
        s3().put_object(Bucket=os.environ['S3_BUCKET'], Key=item.id, Body=data, ContentType=content_type)
        item.state = 'ready'
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(503, 'Не удалось сохранить вложение')
    return metadata(item)


def visible(db, task_id, attachment_id, access, lock=False):
    get_item(db, Task, task_id, access, lock=lock)
    stmt = select(Attachment).where(Attachment.id == attachment_id, Attachment.task_id == task_id, Attachment.state == 'ready')
    item = db.scalar(stmt.with_for_update() if lock else stmt)
    if not item:
        raise HTTPException(404, 'Вложение не найдено')
    return item


@router.get('/tasks/{task_id}/attachments/{attachment_id}')
def get_attachment(task_id: str, attachment_id: str, download: bool = False, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    item = visible(db, task_id, attachment_id, access)
    try:
        data = s3().get_object(Bucket=os.environ['S3_BUCKET'], Key=item.id)['Body'].read()
    except Exception:
        raise HTTPException(503, 'Не удалось прочитать вложение')
    from urllib.parse import quote
    disposition = 'attachment' if download else 'inline'
    return Response(data, media_type=item.content_type, headers={'Content-Disposition': f"{disposition}; filename*=UTF-8''{quote(item.name, safe='')}", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store'})


@router.delete('/tasks/{task_id}/attachments/{attachment_id}', status_code=204)
def delete_attachment(task_id: str, attachment_id: str, db: Session = Depends(get_db), access: Access = Depends(require_access)):
    item = visible(db, task_id, attachment_id, access, lock=True)
    item.state = 'deleted'
    db.commit()
    cleanup()
