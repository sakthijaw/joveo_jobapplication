"""Argon2id password hashing and validation."""

from __future__ import annotations

import re

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

_HASHER = PasswordHasher()
_HAS_LETTER = re.compile(r"[A-Za-z]")
_HAS_DIGIT = re.compile(r"\d")


def validate_password_strength(password: str) -> str | None:
    """Validate password length (10-128) and letter+digit rule; return error reason or None."""
    if not (10 <= len(password) <= 128):
        return "Password must be between 10 and 128 characters."
    if not _HAS_LETTER.search(password) or not _HAS_DIGIT.search(password):
        return "Password must contain at least one letter and one digit."
    return None


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _HASHER.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash."""
    try:
        return _HASHER.verify(password_hash, password)
    except (VerifyMismatchError, Exception):
        return False
