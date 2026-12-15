# In-app notifications — Test Cases

> Derived from `specifications/notifications/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria.
- Exactly two notification types exist: `OVERDUE` and `FINAL_OVERSTAY` (§7).

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2 (owner of V2), security S1, admin A1.
- V1 is on premises with `expected_end_time` 10:45.

---

## 1. Overdue notification — trigger and content

### TC-NTF-001 — An OVERDUE transition creates exactly one notification for the registering interviewer
**Type:** Positive · **Traces:** **AC-5**, FR-5.2, §8 derived

**Preconditions:** V1 is `CHECKED_IN` with `extensions_used` = 0.

**Steps**
1. Let the effective end time pass with no check-out.

**Expected result**
- Exactly one notification of type `OVERDUE` is created, addressed to I1 and to nobody else.
- It is visible to I1 within one minute of the end time elapsing.

### TC-NTF-002 — The notification shows all required content
**Type:** Positive · **Traces:** FR-5.3, §8 derived

**Steps**
1. As I1, open the overdue notification.

**Expected result**
- Shows candidate name, scheduled start and expected end times, how long the visit is
  overdue, extensions used so far, and the extend action.

### TC-NTF-003 — The elapsed overdue time is accurate and advances
**Type:** Positive · **Traces:** FR-5.3

**Steps**
1. View the notification shortly after it is raised, then again later.

**Expected result**
- The overdue duration reflects the real elapsed time since the effective end time.

### TC-NTF-004 — Times are displayed in local site time
**Type:** Positive · **Traces:** NFR-5.2, A5

**Steps**
1. Compare the times on the notification against the stored UTC values.

**Expected result**
- Displayed in local site time; stored in UTC.

### TC-NTF-005 — Notification wording is plain and not distinguished by colour alone
**Type:** Positive · **Traces:** NFR-4.4

**Steps**
1. View an `OVERDUE` and a `FINAL_OVERSTAY` notification in greyscale.

**Expected result**
- Both are plain-language, and the urgency of the final overstay is carried by text and
  icon, remaining distinguishable without colour.

### TC-NTF-006 — A visit produces at most two OVERDUE and one FINAL_OVERSTAY notification
**Type:** Boundary · **Traces:** FR-5.2, FR-6.5, §4.2, §4 (Trigger — overdue)

**Steps**
1. Drive V1 through the full cycle: overdue → extend → overdue → extend → overstay.
2. Count the notifications raised for V1.

**Expected result**
- At most three in total: two of type `OVERDUE` and one of type `FINAL_OVERSTAY`.

### TC-NTF-007 — Re-entering OVERDUE after an extension raises a fresh notification
**Type:** Positive · **Traces:** FR-6.5, FR-5.2

**Preconditions:** V1 is `EXTENDED` with 1 extension used; its new end time passes.

**Steps**
1. Let the evaluation run.

**Expected result**
- A new `OVERDUE` notification is raised to I1.

---

## 2. Final overstay notification

### TC-NTF-008 — An OVERSTAY transition creates a FINAL_OVERSTAY notification
**Type:** Positive · **Traces:** **AC-8**, FR-7.2, §8 derived

**Preconditions:** V1 has `extensions_used` = 2 and its effective end time passes.

**Steps**
1. Let the evaluation run.

**Expected result**
- A notification of type `FINAL_OVERSTAY` is raised to I1.
- Its message states that no extensions remain and that security has been alerted.

### TC-NTF-009 — The final notification offers no extend action
**Type:** Negative · **Traces:** FR-7.2, FR-6.4, §8 derived

**Steps**
1. As I1, open the `FINAL_OVERSTAY` notification.

**Expected result**
- No extend action is present, since extension is permanently disabled for that visit.

### TC-NTF-010 — The final notification is informational only
**Type:** Negative · **Traces:** FR-7.3, BR-7, §4 (Trigger — final overstay)

**Steps**
1. As I1, look for any action on the final notification that could resolve the situation.

**Expected result**
- None exists. The matter rests with security until check-out.

---

## 3. Presentation and persistence (FR-5.4)

### TC-NTF-011 — An unread notification raises the badge / bell count
**Type:** Positive · **Traces:** FR-5.4, §8 derived

**Steps**
1. As I1, view the portal with one unread notification outstanding.

**Expected result**
- A badge or bell indicator shows the unread count.

### TC-NTF-012 — Unread notifications survive logout and re-login
**Type:** Positive · **Traces:** FR-5.4, §8 derived

**Steps**
1. With an unread notification outstanding, I1 signs out and signs back in.

**Expected result**
- The notification and its unread count are intact — they are stored server-side against
  the recipient, not held in a client session.

### TC-NTF-013 — Unread notifications survive a browser or device change
**Type:** Positive · **Traces:** FR-5.4

**Steps**
1. I1 signs in from a different browser or device.

**Expected result**
- The same outstanding notification and count appear.

### TC-NTF-014 — A new notification appears without a manual page reload
**Type:** Positive · **Traces:** FR-5.4, FR-2.6, NFR-2.2

**Steps**
1. With I1 viewing the portal without reloading, let one of their visits become `OVERDUE`.

**Expected result**
- The notification and the badge count appear without a manual reload.
- *The transport is undecided (O-1); only the user-visible behaviour is asserted.*

### TC-NTF-015 — A notification stays unread until acted upon or the visit is checked out
**Type:** Negative · **Traces:** FR-5.4, §8 derived

**Steps**
1. Leave the notification untouched while other events occur on the visit — an
   acknowledgement by security, a dashboard view, a page reload.

**Expected result**
- It remains unread and visible. No other event clears it.

---

## 4. Clearing

### TC-NTF-016 — Granting an extension clears the prompting notification
**Type:** Positive · **Traces:** **AC-6**, FR-6.5, §8 derived

**Steps**
1. As I1, extend from the overdue notification.

**Expected result**
- The notification is marked read, with a `read at` timestamp recorded.
- The unread count decreases.

### TC-NTF-017 — Check-out clears any outstanding notification for the visit
**Type:** Positive · **Traces:** FR-5.4, FR-4.3, §8 derived

**Preconditions:** I1 has an unread `OVERDUE` notification for V1.

**Steps**
1. As S1, check V1 out.
2. As I1, view the notification area.

**Expected result**
- The outstanding notification is cleared; the matter is closed.

### TC-NTF-018 — Check-out also clears a FINAL_OVERSTAY notification
**Type:** Positive · **Traces:** FR-5.4, FR-4.3, §8 derived

**Preconditions:** I1 has an unread `FINAL_OVERSTAY` notification for V1.

**Steps**
1. As S1, check V1 out.

**Expected result**
- The `FINAL_OVERSTAY` notification is cleared.

### TC-NTF-019 — Clearing sets the read flag and read-at timestamp
**Type:** Positive · **Traces:** §7, FR-6.5

**Steps**
1. Clear a notification and inspect the record.

**Expected result**
- `read flag` is set and `read at` holds a server-set timestamp.

### TC-NTF-020 — Clearing a notification never changes visit state
**Type:** Negative · **Traces:** §4 (Clearing), §6, §8 derived

**Steps**
1. Record V1's state, clear its notification, and compare.

**Expected result**
- The visit state is unchanged. Clearing is a change to the interviewer's view only.

### TC-NTF-021 — Clearing a notification never clears the dashboard overstay alert
**Type:** Security · **Traces:** BR-7, FR-7.3, §8 derived

**Preconditions:** V1 is `OVERSTAY`, pinned in red on the dashboard; I1 has the
`FINAL_OVERSTAY` notification.

**Steps**
1. As I1, read / dismiss the notification.
2. As S1, view the dashboard.

**Expected result**
- The red alert is still active and the row still pinned. Only check-out clears it.

---

## 5. Channel restriction (FR-5.5 / D-4)

### TC-NTF-022 — No message is dispatched over email, SMS or chat for any notification event
**Type:** Negative · **Traces:** FR-5.5, D-4, §2.2, §8 derived

**Steps**
1. Drive a visit through overdue, extension, second overdue, overstay and check-out.
2. Inspect all outbound channels and any configured integrations.

**Expected result**
- No email, SMS, WhatsApp, Slack or Teams message is sent for any event.
  In-app is the only channel.

### TC-NTF-023 — No external notification channel is configurable in v1
**Type:** Negative · **Traces:** FR-5.5, §11

**Steps**
1. As A1, look for any setting to enable an external channel.

**Expected result**
- None exists; these channels are explicitly deferred.

---

## 6. Events that raise no notification

### TC-NTF-024 — A NO_SHOW transition raises no notification
**Type:** Negative · **Traces:** **AC-11**, FR-8.2, §8 derived

**Preconditions:** V1 is `EXPECTED` on a past date.

**Steps**
1. Run the end-of-day job.
2. As I1 and A1, view notifications; then view the visit history.

**Expected result**
- No notification is created for anyone; this module is inert for that transition.
- The no-show still appears in the interviewer's and Admin's visit history.

### TC-NTF-025 — No notification is defined for other lifecycle events
**Type:** Negative · **Traces:** §4 (Other lifecycle events), §7

**Steps**
1. Perform registration, check-in, cancellation, extension grant, check-out and purge.
2. Inspect notifications created.

**Expected result**
- None of these events creates a notification beyond the two defined overdue-family types.

### TC-NTF-026 — Only the two defined types are ever stored
**Type:** Negative · **Traces:** §7, §8 derived

**Steps**
1. Inspect all stored notifications across a full lifecycle.

**Expected result**
- Every record carries type `OVERDUE` or `FINAL_OVERSTAY` and no other value.

---

## 7. Recipient scoping and authorisation

### TC-NTF-027 — A notification is readable only by its recipient
**Type:** Security · **Traces:** **AC-10**, NFR-3.3, §8 derived

**Steps**
1. As I1, attempt to read I2's notification, including by direct identifier.

**Expected result**
- Refused by the server; no content of I2's notification or the visit behind it is returned.

### TC-NTF-028 — An interviewer cannot act on another interviewer's notification
**Type:** Security · **Traces:** **AC-10**, NFR-3.2, NFR-3.3

**Steps**
1. As I1, attempt to extend from I2's notification by a direct request.

**Expected result**
- Refused server-side; V2 is unchanged.

### TC-NTF-029 — Security does not receive these notifications
**Type:** Negative · **Traces:** §3, FR-7.2

**Steps**
1. Drive V1 to `OVERDUE` and then `OVERSTAY`.
2. As S1, view the notification area.

**Expected result**
- No notification is addressed to S1. Security awareness comes through the dashboard,
  a separate and parallel channel.

### TC-NTF-030 — The recipient is always the registering interviewer
**Type:** Positive · **Traces:** FR-5.2, §6

**Preconditions:** A1 (Admin) registered V2 on behalf of I2.

**Steps**
1. Drive V2 to `OVERDUE`.

**Expected result**
- The notification is addressed to I2, the registering interviewer named on the visit —
  not to A1 who created it.

### TC-NTF-031 — Nobody can view or act on another user's notifications
**Type:** Security · **Traces:** §3, NFR-3.2

**Steps**
1. As S1 and then A1, attempt to read I1's notification list.

**Expected result**
- Refused. The capability is absent for every role, Admin included.

---

## 8. Timestamps and retention

### TC-NTF-032 — Notification timestamps are server-set
**Type:** Security · **Traces:** NFR-3.4, §8 derived

**Steps**
1. Create and clear a notification while supplying client-side timestamps.

**Expected result**
- `created at` and `read at` are server-set; the supplied values have no effect.

### TC-NTF-033 — Candidate data in notification content does not survive the purge
**Type:** Security · **Traces:** FR-10.1, FR-10.2, BR-10, §5

**Preconditions:** A visit with notifications is older than 90 days.

**Steps**
1. Run the retention purge.
2. Inspect the retained notification content.

**Expected result**
- No candidate-identifying detail remains in the notification message; the candidate is
  non-identifiable, so retained notification content does not defeat the purge.

### TC-NTF-034 — This module writes no audit entries of its own
**Type:** Positive · **Traces:** §5, FR-9.3

**Steps**
1. Raise and clear notifications, then read the audit trail.

**Expected result**
- The audit entries present are those written by `overstay`, `extensions` and
  `check-out`; no separate notification events appear.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-5 | TC-NTF-001 |
| AC-6 | TC-NTF-016 |
| AC-8 | TC-NTF-008 |
| AC-10 | TC-NTF-027, 028 |
| AC-11 | TC-NTF-024 |
| FR-5.2 | TC-NTF-001, 006, 007, 030 |
| FR-5.3 | TC-NTF-002, 003 |
| FR-5.4 | TC-NTF-011, 012, 013, 014, 015, 017, 018 |
| FR-5.5 / D-4 | TC-NTF-022, 023 |
| FR-6.5 | TC-NTF-007, 016, 019 |
| FR-7.2 | TC-NTF-008, 009, 029 |
| FR-7.3 / BR-7 | TC-NTF-010, 021 |
| FR-4.3 | TC-NTF-017, 018 |
| FR-8.2 | TC-NTF-024 |
| FR-9.3 | TC-NTF-034 |
| FR-10.1 / FR-10.2 / BR-10 | TC-NTF-033 |
| NFR-2.2 / FR-2.6 | TC-NTF-014 |
| NFR-3.2 / NFR-3.3 | TC-NTF-027, 028, 031 |
| NFR-3.4 / NFR-5.2 | TC-NTF-004, 032 |
| NFR-4.4 | TC-NTF-005 |
| §7 (Notification entity) | TC-NTF-019, 026 |
| §4.2 (bounded cycle) | TC-NTF-006 |
| O-1 (open: transport) | TC-NTF-014 |
