# 11 — Notifications

> Spec: [`../specifications/notifications/spec.md`](../specifications/notifications/spec.md) ·
> Tests: `../specifications/notifications/test-cases.md` · Phase 3
> Depends on: [10 Overstay](10-overstay.md), [09 Extensions](09-extensions.md),
> [08 Check-out](08-check-out.md)

In-app only (D-4). No email, SMS, WhatsApp, Slack or Teams in v1 — and none configured.

## Data

Owns **Notification** — `id`, `recipient_id`, `visit_id`, `type`, `message`, `is_read`,
`created_at`, `read_at`. Reads the Visit to compose the message. Writes **no audit events** of its
own; the underlying transitions are audited by their own features.

## The two types — and only these two

| Type | Raised when | Carries |
|---|---|---|
| `OVERDUE` | Effective end time passes with extensions remaining | Candidate name, scheduled start and expected end, how long overdue, extensions used, and the extend action |
| `FINAL_OVERSTAY` | Effective end time passes with both extensions used | The same context, stating no extensions remain and security has been alerted. **No extend action.** |

Anything beyond these two would be a new requirement.

## API

```
GET  /api/notifications              -> {unread_count, items[]}
POST /api/notifications/{id}/read
POST /api/notifications/read-all
```

## Rules to enforce server-side

- The recipient is **always the registering interviewer**, and a notification is private to that
  recipient. One interviewer reading or acting on another's is refused (NFR-3.3, AC-10).
- **Stored server-side, not in the session**, so unread notifications survive logout and re-login
  (FR-5.4).
- They persist until the interviewer acts on them **or** the visit is checked out — both set
  `is_read` and `read_at`.
- Clearing a notification changes **nothing** about the visit, and never clears the security
  dashboard's overstay alert (BR-7).
- **No notification is created for a no-show** (FR-8.2) — this feature must be inert for that
  transition. Nor for registration, check-in, cancellation, extension grant, check-out or purge.
- A visit may produce at most three in its life: two `OVERDUE` and one `FINAL_OVERSTAY`.
- Message content holds candidate data and is therefore subject to the 90-day purge
  ([14](14-data-retention.md)) — after purge the candidate must not be identifiable from it.

## Implementation steps

1. `services/notifications.py` — `raise_overdue()`, `raise_final_overstay()`, `clear_for_visit()`,
   `list_for(user)`.
2. `routers/notifications.py` — the three routes, scoped to the signed-in recipient.
3. Called from [10](10-overstay.md) on transition and from [08](08-check-out.md) and
   [09](09-extensions.md) on clear.

## UI

Screen 04, an overlay on any route (`../design/screens/04-notifications-and-extensions.md`). A
bell with an unread badge in the header — **Interviewer and Admin only**. Security has no bell at
all: their overstay awareness is the dashboard alert, not a notification.

Newest first, 70 vh maximum. An `OVERDUE` item carries the extend control; a `FINAL_OVERSTAY` item
carries none and says security has been alerted. The panel footer states plainly that only
check-out clears the security alert. The badge is `aria-live="polite"` and polls on the same 10 s
interval as the dashboard.

## Tests — `test_notifications.py`

- An `OVERDUE` transition notifies the registering interviewer and nobody else.
- Unread notifications survive sign-out and sign-in.
- Granting an extension clears the prompting notification; check-out clears any outstanding one,
  `FINAL_OVERSTAY` included.
- A no-show transition creates **nothing**.
- One interviewer cannot read or clear another's.
- Clearing never alters visit state or the dashboard alert.

## Done when

The right interviewer is told, at the right two moments, in-app only — and the record follows them
across sessions.
