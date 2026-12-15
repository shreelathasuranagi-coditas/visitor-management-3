"""`GET /api/config` — every tunable the UI renders rather than hard-codes (D-13, T-2.6)."""

from fastapi import APIRouter

import config as app_config
from schemas import AppConfigOut

router = APIRouter()


@router.get("/api/config", response_model=AppConfigOut)
def get_config() -> AppConfigOut:
    return AppConfigOut(
        site_timezone=app_config.SITE_TZ,
        consent_notice=app_config.CONSENT_NOTICE,
        grace_minutes=app_config.GRACE_MINUTES,
        extension_minutes=app_config.EXTENSION_MINUTES,
        max_extensions=app_config.MAX_EXTENSIONS,
        poll_interval_seconds=app_config.POLL_INTERVAL_SECONDS,
        end_of_day_label=app_config.END_OF_DAY_LABEL,
    )
