# Notifications — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The Notifications module is the single channel by which the system tells a registering interviewer that their candidate is still on the premises past the agreed time, and what they can do about it. It raises an `OVERDUE` notification when a visit's effective end time elapses, and a final `FINAL_OVERSTAY` notification when no extensions remain and security has been alerted. Delivery is strictly **in-app only** (D-4, FR-5.5); no email, SMS or chat channel exists in v1.

The module owns the notification record, its unread state, its presentation as a badge/bell in the interviewer's portal, and the rules for when it clears. It does not decide *when* a visit becomes overdue or overstayed (see `overstay`), nor does it perform the extension (see `extensions`).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-5.2 | Raises an in-app notification to the registering interviewer when a visit becomes `OVERDUE`. |
| FR-5.3 | Presents candidate name, scheduled times, how long overdue, extensions used so far, and the available actions. |
| FR-5.4 | Shows unread notifications as a badge/bell, persists them until acted upon or the visit is checked out, and survives logout and re-login. |
| FR-5.5 | Enforces in-app-only delivery — no email, SMS or chat. |
| FR-7.2 | Raises the final in-app notification stating no extensions remain and security has been alerted. |
| §7 | Owns the Notification entity: recipient, visit, type (`OVERDUE` \| `FINAL_OVERSTAY`), message, read flag, created at, read at. |
| D-4 | Implements the confirmed decision that the overstay notification channel is in-app only. |
| FR-8.2 | Sends no notification for no-shows; they appear in visit history only. |
| O-1 | Delivery/refresh mechanism depends on the undecided stack; behaviour only is specified. |

## 3. Roles and permissions

| Action | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Receive overdue / final overstay notification | ✔ (own registrations) | ✘ (sees dashboard alerts instead) | ✔ (where they are the acting interviewer; otherwise dashboard) |
| View own notification list and unread badge | ✔ | — | ✔ |
| View or act on another user's notifications | ✘ | ✘ | ✘ |
| Act from a notification (extend) | ✔ (own, subject to the cap) | ✘ | ✔ |

A notification is addressed to exactly one recipient — the visit's registering interviewer (FR-5.2) — and is readable only by that recipient. Security and Admin receive overstay awareness through the security dashboard rather than this channel (§3, FR-7.2). Access is enforced server-side on every request (NFR-3.2); an interviewer cannot read another interviewer's notifications or the visits behind them by any path (NFR-3.3, AC-10).

## 4. Functional behaviour

**Trigger — overdue (FR-5.2).** When `overstay` determines that a visit's effective end time (`expected_end_time` plus any granted extensions) has passed with the visitor still on premises and at least one extension remaining, the visit becomes `OVERDUE` and this module creates a notification of type `OVERDUE` for the registering interviewer. One notification corresponds to one overdue event; because a visit can re-enter `OVERDUE` after an extension expires (FR-6.5, §4.2), a visit may produce up to three overdue-family notifications in its life — at most two `OVERDUE` and one `FINAL_OVERSTAY`.

**Trigger — final overstay (FR-7.2).** When the effective end time passes with both extensions used, the visit becomes `OVERSTAY` and this module creates a notification of type `FINAL_OVERSTAY` for the registering interviewer. Its message states that no extensions remain and that security has been alerted. It carries no extend action, since extension is permanently disabled for that visit (FR-7.2, FR-6.4). This is an informational closing notice: the interviewer can no longer resolve the situation, which now rests with security until check-out (FR-7.3, BR-7).

**Content (FR-5.3).** Each notification shows the candidate name, the scheduled start and expected end times, how long the visit is overdue, the number of extensions used so far, and the actions available — for an `OVERDUE` notification, extend by 15 minutes where extensions remain (FR-6.1); for `FINAL_OVERSTAY`, none. Times are displayed in local site time (NFR-5.2). Wording is plain and unambiguous, and the urgency of a final overstay is conveyed by text and icon, not colour alone (NFR-4.4).

**Presentation and persistence (FR-5.4).** Unread notifications surface as a badge or bell indicator in the interviewer's portal with an unread count. They persist until one of two things happens: the interviewer acts on them, or the visit is checked out. Unread notifications survive logout and re-login — they are stored server-side against the recipient, not held in a client session — so an interviewer who closes the portal and returns later still sees the outstanding alert. New notifications should become visible without a manual page reload, consistent with the near-real-time behaviour expected elsewhere (FR-2.6, NFR-2.2); the mechanism depends on the undecided stack (O-1).

**Clearing (FR-5.4, FR-6.5).** A notification clears when:
- the interviewer acts on it — granting an extension clears the current notification for that visit (FR-6.5) — or
- the visit is checked out (FR-4.3), which clears any outstanding notification for that visit, including a `FINAL_OVERSTAY`, since the matter is closed.

Clearing sets the read flag and `read at` on the Notification record. Clearing a notification is a change to the interviewer's view only: it never changes the visit's state, and it never clears the security dashboard's overstay alert, which only check-out can do (BR-7, FR-7.3).

**Channel restriction (FR-5.5, D-4).** In-app is the only channel. No email, SMS, WhatsApp, Slack or Teams delivery is implemented or configured in v1 (§2.2); these are explicitly deferred (§11).

**No-shows (FR-8.2).** When the end-of-day process moves an `EXPECTED` visit on a past date to `NO_SHOW` (FR-8.1), **no notification is created** for anyone. The no-show appears in the interviewer's and Admin's visit history only (FR-8.2, FR-9.1). This module must be inert for that transition.

**Other lifecycle events.** No notification is defined for registration, check-in, cancellation, extension grant, check-out or purge. The Notification type enumeration is exactly `OVERDUE` and `FINAL_OVERSTAY` (§7); anything beyond those two would be a new requirement.

## 5. Data touched

Owns the **Notification** entity (§7): `id`, `recipient` (→ User), `visit` (→ Visit), `type` (`OVERDUE` | `FINAL_OVERSTAY`), `message`, `read flag`, `created at`, `read at`. Creates records on overdue and overstay transitions; updates the read flag and read-at timestamp on clearing.

Reads from the **Visit** entity to compose the message and the view: candidate name, scheduled start time, expected end time, effective end time, extensions used, state, interviewer.

Reads from **User** the recipient identity and role (§7).

Writes no audit entries of its own — the underlying state changes are audited by `overstay`, `extensions` and `check-out` (FR-9.3).

Candidate personal data appearing in a notification message is subject to the 90-day purge (FR-10.1, BR-10); after purge the candidate must be non-identifiable (FR-10.2), so retained notification content must not defeat that.

## 6. Rules and constraints

- Delivery is in-app only; no email, SMS or chat notification in v1 (FR-5.5, D-4, §2.2).
- The recipient is always the registering interviewer of the visit (FR-5.2); notifications are private to that recipient and enforced server-side (NFR-3.2, NFR-3.3).
- Exactly two notification types exist: `OVERDUE` and `FINAL_OVERSTAY` (§7).
- An `OVERDUE` notification is raised when the effective end time passes with the visitor inside and extensions remaining; a `FINAL_OVERSTAY` notification is raised when it passes with both extensions used (FR-5.2, FR-7.1, FR-7.2).
- Unread notifications persist until acted upon or until the visit is checked out, and survive logout and re-login (FR-5.4).
- Granting an extension clears the current notification for that visit (FR-6.5); check-out clears any remaining one (FR-4.3).
- Clearing a notification never clears the security dashboard's overstay alert — only check-out does (BR-7, FR-7.3) — and never alters visit state.
- A `FINAL_OVERSTAY` notification offers no extend action (FR-7.2, FR-6.4).
- No notification is produced for a no-show (FR-8.2).
- All timestamps on notifications are server-set (NFR-3.4), stored in UTC and displayed in local site time (NFR-5.2).
- Notification text and indicators must be plain, unambiguous and distinguishable by more than colour alone (NFR-4.4).
- The transport by which an unread badge updates without a reload depends on the undecided technology stack (O-1) and is deliberately left open; only the user-visible behaviour is fixed here.

## 7. Dependencies on other modules

- `overstay` — the sole trigger source: signals the `OVERDUE` transition (FR-5.2) and the `OVERSTAY` transition (FR-7.2).
- `extensions` — hosts the extend action presented on an `OVERDUE` notification (FR-6.1) and causes the notification to clear when an extension is granted (FR-6.5).
- `check-out` — clears any outstanding notification for a visit on check-out (FR-5.4, FR-4.3).
- `visits` — supplies the visit data shown in the notification: candidate name, scheduled times, effective end time, extensions used, state.
- `auth` — authenticates the recipient and enforces that notifications are visible only to their owner (NFR-3.2, NFR-3.3).
- `users` — resolves the recipient User record (§7).
- `registration` — establishes which interviewer is the recipient (FR-1.1, FR-1.4).
- `no-show` — explicitly produces no notification from this module (FR-8.2).
- `data-retention` — governs purge of candidate details that appear in notification content (FR-10.1, FR-10.2).
- `security-dashboard` — the parallel, separate awareness channel for Security and Admin; notifications are not that channel (FR-7.2).

## 8. Acceptance criteria

Restated from §9 (the parts that bear on this module):

- **AC-5** A visit's expected end time passes with the candidate still inside; within one minute the interviewer sees an in-app notification (and the row turns amber on the security dashboard).
- **AC-6** The interviewer extends by 15 minutes; the notification clears (and the effective end time increases by exactly 15 minutes, the extension count reads 1).
- **AC-8** The second extension expires with the candidate still inside; the interviewer receives a final notification (and the visit is pinned in red on the security dashboard).
- **AC-11** A registration never checked in is automatically marked `NO_SHOW` after end of day — with no notification raised (FR-8.2).

Derived from the covered requirements:

- An `OVERDUE` transition creates exactly one notification, of type `OVERDUE`, addressed to the visit's registering interviewer and to nobody else (FR-5.2).
- The notification displays candidate name, scheduled start and expected end times, elapsed overdue time, extensions used so far, and the extend action where extensions remain (FR-5.3).
- An unread notification raises the badge/bell count in the interviewer's portal (FR-5.4).
- Logging out and logging back in leaves the unread notification and its count intact (FR-5.4).
- A notification remains unread and visible until the interviewer acts on it or the visit is checked out; no other event clears it (FR-5.4).
- Granting an extension marks the prompting notification read, with a read-at timestamp recorded (FR-6.5, §7).
- Checking out a visit clears any outstanding notification for it, including a `FINAL_OVERSTAY` (FR-5.4, FR-4.3).
- An `OVERSTAY` transition creates a `FINAL_OVERSTAY` notification whose message states that no extensions remain and that security has been alerted, and which offers no extend action (FR-7.2).
- Clearing or reading a notification leaves the visit state and the security dashboard's red alert unchanged (BR-7, FR-7.3).
- No message is dispatched over email, SMS or any chat channel for any notification event (FR-5.5, D-4).
- A visit moved to `NO_SHOW` produces no notification for the interviewer or Admin, while still appearing in visit history (FR-8.2).
- A request by one interviewer to read or act on another interviewer's notification is refused by the server (NFR-3.3, AC-10).
- Stored notifications carry only the two defined types, and their timestamps are server-set and shown in local site time (§7, NFR-3.4, NFR-5.2).
