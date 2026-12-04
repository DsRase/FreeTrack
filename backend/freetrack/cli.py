import getpass
import sys

from sqlalchemy import delete, select

from .auth import Access, BrowserSession, LoginLimit, Owner, Token, password_hasher
from .domain import default_type
from .db import SessionLocal, new_id


def main():
    if sys.argv[1:] != ["set-password"]:
        raise SystemExit("Usage: python -m freetrack.cli set-password")
    password = getpass.getpass("New owner password: ")
    if len(password) < 12 or len(password) > 1024:
        raise SystemExit("Password must contain 12–1024 characters")
    if password != getpass.getpass("Repeat password: "):
        raise SystemExit("Passwords do not match")
    password_hash = password_hasher.hash(password)
    with SessionLocal.begin() as db:
        limit = db.scalar(select(LoginLimit).where(LoginLimit.id == 1).with_for_update())
        if limit is None:
            raise SystemExit("Run database migrations first")
        owner = db.scalar(select(Owner))
        if owner is None:
            owner = Owner(id=new_id(), workspace_id=new_id(), password_hash=password_hash)
            db.add(owner)
            db.flush()
        else:
            owner.password_hash = password_hash
        default_type(db, Access(owner.id, owner.workspace_id, "write", "session"))
        db.execute(delete(BrowserSession))
        db.execute(delete(Token))
        limit.attempts = 0
    print("Owner password set; all sessions and tokens revoked.")


if __name__ == "__main__":
    main()
