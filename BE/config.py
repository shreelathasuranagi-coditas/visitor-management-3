"""Every tunable value, named once (plan/plan.md §1, T-1.1).

No service module hardcodes a duration, a limit, or the consent wording.
Everything here is a plain constant; a future config file or admin screen can
replace this module without touching callers.
"""

from datetime import time

SITE_TZ = "Asia/Kolkata"

# A fixed site-local clock time (D-14). The check-in grace window and the
# no-show job both read this single value so they can never disagree.
END_OF_DAY = time(23, 59, 59)
END_OF_DAY_LABEL = "11:59 PM"

GRACE_MINUTES = 60
EXTENSION_MINUTES = 15
MAX_EXTENSIONS = 2
RETENTION_DAYS = 90

# Session inactivity timeouts, resolved per role (D-12).
OFFICE_SESSION_TIMEOUT_MINUTES = 30
GATE_SESSION_TIMEOUT_MINUTES = 12 * 60

# Failed-login throttling.
LOGIN_MAX_FAILURES = 5
LOGIN_THROTTLE_WINDOW_MINUTES = 15

# Password policy, enforced at set-time.
PASSWORD_MIN_LENGTH = 12

# Photo limits (NFR-3.6).
PHOTO_MAX_BYTES = 5 * 1024 * 1024
PHOTO_ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/jpg"}

POLL_INTERVAL_SECONDS = 10

# Scheduler cadences (B8).
OVERSTAY_SWEEP_SECONDS = 20
NO_SHOW_SWEEP_SECONDS = 5 * 60
PURGE_RUN_HOUR = 3  # 03:00 site-local

CONSENT_NOTICE = """Photograph and privacy notice

We are taking your photograph as a record that you entered this building today. It is held securely, is seen only by the staff responsible for your visit and for site security, and is not used for any other purpose. We do not use it to identify you automatically or match it against any other record.

Your photograph, and the details given when your interview was arranged — your name, mobile number, email address, the type and last four digits of your ID, and the role you applied for — are permanently deleted 90 days after your visit. After that, only an anonymous record of the visit's date and times remains, which cannot be traced back to you.

We never record your full ID number at any point.

If you would like your details deleted sooner, tell your interviewer and they will arrange it."""
