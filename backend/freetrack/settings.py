import re
from typing import Literal
from zoneinfo import available_timezones

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .auth import Access, Owner, require_access, require_owner
from .db import Base, get_db, new_id

router = APIRouter(prefix="/api/v1", tags=["settings"])
BUILTIN_THEMES = {"system", "light", "dark", "sepia", "solarized-light", "solarized-dark", "nord", "dracula", "gruvbox-dark", "monokai", "high-contrast"}


class Theme(Base):
    __tablename__ = "themes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(100))
    background: Mapped[str] = mapped_column(String(7))
    surface: Mapped[str] = mapped_column(String(7))
    text: Mapped[str] = mapped_column(String(7))
    accent: Mapped[str] = mapped_column(String(7))


class SettingsInput(BaseModel):
    language: Literal["ru", "en"]
    timezone: str = Field(max_length=100)
    theme: str = Field(max_length=36)

    @field_validator("timezone")
    @classmethod
    def timezone_exists(cls, value):
        if value not in available_timezones():
            raise ValueError("Invalid timezone")
        return value


def luminance(color):
    values = [int(color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values]
    return sum(a * b for a, b in zip(linear, (.2126, .7152, .0722)))


class ThemeInput(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    background: str
    surface: str
    text: str
    accent: str

    @field_validator("background", "surface", "text", "accent")
    @classmethod
    def color_valid(cls, value):
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
            raise ValueError("Use #RRGGBB")
        return value

    def validate_contrast(self):
        text = luminance(self.text)
        for color in (self.background, self.surface):
            other = luminance(color)
            if (max(text, other) + .05) / (min(text, other) + .05) < 4.5:
                raise HTTPException(422, "Text contrast must be at least 4.5:1")


def theme_json(t):
    return {key: getattr(t, key) for key in ("id", "name", "background", "surface", "text", "accent")}


@router.get("/timezones")
def list_timezones(access: Access = Depends(require_access)):
    return sorted(available_timezones())


@router.get("/settings")
def get_settings(access: Access = Depends(require_access), db: Session = Depends(get_db)):
    owner = db.get(Owner, access.actor_id)
    return {"language": owner.language, "timezone": owner.timezone, "theme": owner.theme if owner.theme in BUILTIN_THEMES else "system"}


@router.put("/settings")
def update_settings(body: SettingsInput, access: Access = Depends(require_access), db: Session = Depends(get_db)):
    if body.theme not in BUILTIN_THEMES:
        raise HTTPException(422, "Unknown theme")
    owner = db.get(Owner, access.actor_id)
    owner.language, owner.timezone, owner.theme = body.language, body.timezone, body.theme
    db.commit()
    return body.model_dump()


@router.get("/themes")
def list_themes(access: Access = Depends(require_access), db: Session = Depends(get_db)):
    return [theme_json(t) for t in db.scalars(select(Theme)).all()]
