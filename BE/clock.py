"""The single time source (NFR-3.4, NFR-5.2, T-1.2).

No other module calls `datetime.utcnow()` or `datetime.now()`. Tests patch
`now()` here to freeze and advance time, which is what makes the overstay,
extension and purge paths testable at all.
"""

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import config

_SITE_ZONE = ZoneInfo(config.SITE_TZ)

# Test hook: when set, `now()` returns this instead of the real wall clock.
_frozen: datetime | None = None


def now() -> datetime:
    """The current instant, timezone-aware, in UTC."""
    if _frozen is not None:
        return _frozen
    return datetime.now(timezone.utc)


def freeze(at: datetime) -> None:
    """Test-only: pin `now()` to a fixed instant."""
    global _frozen
    _frozen = at if at.tzinfo else at.replace(tzinfo=timezone.utc)


def advance(delta: timedelta) -> None:
    """Test-only: move the frozen clock forward (or backward)."""
    global _frozen
    if _frozen is None:
        raise RuntimeError("clock is not frozen")
    _frozen = _frozen + delta


def unfreeze() -> None:
    global _frozen
    _frozen = None


def to_site_local(value: datetime) -> datetime:
    """A UTC-aware instant, rendered in site-local time."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(_SITE_ZONE)


def site_today() -> date:
    """"Today", as the site-local calendar sees it (A5)."""
    return to_site_local(now()).date()


def site_local_combine(on: date, hour: int, minute: int, second: int = 0) -> datetime:
    """A site-local wall-clock time on a given date, converted to UTC."""
    local = datetime(on.year, on.month, on.day, hour, minute, second, tzinfo=_SITE_ZONE)
    return local.astimezone(timezone.utc)


def end_of_day(on: date) -> datetime:
    """The single `END_OF_DAY` instant (site-local 23:59:59) for a given date, in UTC."""
    eod = config.END_OF_DAY
    return site_local_combine(on, eod.hour, eod.minute, eod.second)
