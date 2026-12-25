"""Accounts, passwords, and login tokens.

Passwords are stored as PBKDF2 hashes. Login tokens are random, and only their
SHA-256 hash is stored. Guests are identified by a random ID kept in the browser.
"""
import hashlib
import hmac
import re
import secrets
import uuid

from fastapi import Depends, Header, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session as DBSession

from .db import get_db
from .models import AuthToken, User

ITERATIONS = 200_000
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
GUEST_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")


class AuthError(ValueError):
    """Bad input or bad credentials. The message is shown to the learner."""


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, iterations, salt_hex, digest_hex = stored.split("$")
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), int(iterations))
    return hmac.compare_digest(digest.hex(), digest_hex)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _issue_token(db: DBSession, user: User) -> str:
    token = secrets.token_urlsafe(32)
    db.add(AuthToken(token_hash=_hash_token(token), user_id=user.id))
    db.commit()
    return token


def register(db: DBSession, email: str, name: str, password: str) -> tuple[User, str]:
    email = email.strip().lower()
    name = name.strip()
    if not EMAIL_RE.match(email):
        raise AuthError("Enter a valid email address.")
    if not name:
        raise AuthError("Enter your name.")
    if len(password) < 8:
        raise AuthError("Use a password of at least 8 characters.")
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise AuthError("An account with this email already exists. Sign in instead.")
    user = User(id=str(uuid.uuid4()), email=email, name=name[:120], password_hash=hash_password(password))
    db.add(user)
    db.commit()
    return user, _issue_token(db, user)


def login(db: DBSession, email: str, password: str) -> tuple[User, str]:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user is None or not verify_password(password, user.password_hash):
        raise AuthError("Email or password is incorrect.")
    return user, _issue_token(db, user)


def logout(db: DBSession, token: str) -> None:
    db.execute(delete(AuthToken).where(AuthToken.token_hash == _hash_token(token)))
    db.commit()


def user_for_token(db: DBSession, token: str) -> User | None:
    row = db.get(AuthToken, _hash_token(token))
    return db.get(User, row.user_id) if row else None


def current_owner(
    authorization: str | None = Header(default=None),
    x_guest_id: str | None = Header(default=None),
    db: DBSession = Depends(get_db),
) -> str:
    """Identifies the caller: a signed-in user, a guest, or neither (401)."""
    if authorization and authorization.startswith("Bearer "):
        user = user_for_token(db, authorization.removeprefix("Bearer ").strip())
        if user is not None:
            return f"user:{user.id}"
    if x_guest_id and GUEST_RE.match(x_guest_id):
        return f"guest:{x_guest_id}"
    raise HTTPException(status_code=401, detail="Sign in or continue as a guest.")
