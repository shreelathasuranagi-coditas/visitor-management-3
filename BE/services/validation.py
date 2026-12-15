"""Mobile and email normalisation/validation (D-17, S-1)."""

import re

_EMAIL_RE = re.compile(r"^[^@\s]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$")


class ValidationError(Exception):
    pass


def normalise_mobile(raw: str) -> str:
    """Strip spaces, hyphens, brackets; keep an optional leading '+'; require 10-15 digits."""
    stripped = re.sub(r"[\s\-()]", "", raw)
    plus = stripped.startswith("+")
    digits = re.sub(r"\D", "", stripped)
    if not (10 <= len(digits) <= 15):
        raise ValidationError("Enter a valid mobile number (10-15 digits).")
    return ("+" if plus else "") + digits


def normalise_email(raw: str) -> str:
    """One '@', non-empty local part, dotted domain with a 2+ char final label, <=254 chars."""
    value = raw.strip().lower()
    if len(value) > 254:
        raise ValidationError("Email address is too long.")
    if not _EMAIL_RE.match(value):
        raise ValidationError("Enter a valid email address.")
    return value
