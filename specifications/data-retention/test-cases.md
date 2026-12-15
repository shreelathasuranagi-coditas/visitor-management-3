# Data retention and privacy — Test Cases

> Derived from `specifications/data-retention/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1, O-2 open), so neither storage nor job technology
> is assumed.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, Gap, or Open.
- **Gap** — `requirement.md` leaves the point unresolved; the spec flags it for the
  requirement owner rather than deciding it.
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- **The purge clock** runs from the **interview date**, not check-in time or record
  creation time.

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2, security S1, admin A1.
- Visits exist on both sides of the 90-day boundary, in several final states.

---

## 1. Scheduled purge — what is removed

### TC-DRT-001 — A visit 90 days past its interview date loses all candidate personal data
**Type:** Positive · **Traces:** **AC-13**, FR-10.1, BR-10, D-7, §8-1

**Steps**
1. Let the scheduled purge run on an eligible visit.
2. Read the record.

**Expected result**
- Permanently removed: photograph, candidate full name, candidate mobile, candidate
  email, ID proof type, and ID proof last 4 digits.

### TC-DRT-002 — The purge is permanent, not a hide
**Type:** Security · **Traces:** FR-10.1, §4 (Scheduled purge)

**Steps**
1. After a purge, attempt to retrieve the removed values by every available route —
   the log, the export, a direct request, and the audit trail.

**Expected result**
- The data is destroyed, not hidden, and is not recoverable by any role.

### TC-DRT-003 — The stored image is removed from storage, not merely unreferenced
**Type:** Security · **Traces:** FR-10.1, FR-10.5, §8-3

**Steps**
1. Note the photo reference before purge.
2. After purge, attempt to retrieve the image directly from storage using that reference.

**Expected result**
- The image is no longer retrievable. Both the stored image and the reference on the
  visit are gone.

### TC-DRT-004 — The ID last-4 digits are treated as personal detail and purged
**Type:** Positive · **Traces:** FR-10.1, FR-10.4

**Steps**
1. Inspect the ID proof digits after purge.

**Expected result**
- Removed. The four digits are classed as personal detail.

---

## 2. Scheduled purge — what survives

### TC-DRT-005 — The anonymised visit record is retained
**Type:** Positive · **Traces:** **AC-13**, FR-10.2, §8-2

**Steps**
1. Read a purged visit.

**Expected result**
- Still present: visit ID, interview date, scheduled start, expected duration, expected
  end time, effective end time, actual check-in time, actual check-out time, extensions
  used, final state, interviewer, and interview location.

### TC-DRT-006 — The record is retained indefinitely
**Type:** Positive · **Traces:** FR-10.2

**Steps**
1. Let further purge runs execute well beyond the 90-day boundary.

**Expected result**
- The anonymised record persists; it is never deleted.

### TC-DRT-007 — The candidate is non-identifiable after purge
**Type:** Security · **Traces:** FR-10.2, §8-11

**Steps**
1. Inspect every surviving field, the audit trail, notification content and the CSV
   export for the purged visit.

**Expected result**
- Nothing remaining allows the candidate to be identified.

### TC-DRT-008 — The purged flag is set so interfaces can render the record as anonymised
**Type:** Positive · **Traces:** §7, §4 (Anonymisation)

**Steps**
1. Read the visit and view it in the visit log.

**Expected result**
- The purged flag is set, and the row renders as anonymised rather than as having
  lost data.

### TC-DRT-009 — Fields outside both lists are unresolved
**Type:** Gap · **Traces:** §5 (Fields whose treatment requirement.md does not state)

**Steps**
1. After purge, inspect: position applied for, checked in by, checked out by, overstay
   flagged at, overstay acknowledged by, created at, updated at.

**Expected result**
- **Unresolved in `requirement.md` v1.0.** None appears in the FR-10.1 removal list or
  the FR-10.2 retention list. None is a personal detail FR-10.1 enumerates and none
  identifies the candidate, but survival is not stated.
- *Must be confirmed with the requirement owner before build; no expected result is
  asserted here.*

---

## 3. Eligibility and timing

### TC-DRT-010 — Eligibility is driven by the interview date
**Type:** Boundary · **Traces:** FR-10.1, §4 (Scheduled purge)

**Preconditions:** A visit registered long before its interview date, and another checked
in well after its scheduled start, so interview date, creation time and check-in time
all differ.

**Steps**
1. Run the purge.

**Expected result**
- Eligibility is computed from the interview date alone, not from check-in time or
  record creation time.

### TC-DRT-011 — A visit just short of 90 days is not purged
**Type:** Boundary · **Traces:** FR-10.1

**Preconditions:** A visit whose interview date is 89 days past.

**Steps**
1. Run the purge.

**Expected result**
- Untouched; all candidate data remains.

### TC-DRT-012 — A visit at exactly 90 days is purged
**Type:** Boundary · **Traces:** FR-10.1, BR-10

**Preconditions:** A visit whose interview date is exactly 90 days past.

**Steps**
1. Run the purge.

**Expected result**
- Purged. The boundary is inclusive at 90 days.

### TC-DRT-013 — Purge applies to every final state
**Type:** Positive · **Traces:** FR-10.1, §8-4

**Preconditions:** Eligible visits in `CHECKED_OUT`, `NO_SHOW` and `CANCELLED`.

**Steps**
1. Run the purge.

**Expected result**
- All are purged on the same clock. An unattended `NO_SHOW` or `CANCELLED` visit
  carries personal data too.

### TC-DRT-014 — A purged visit is purged only once
**Type:** Boundary · **Traces:** FR-10.1, §8-5

**Steps**
1. Run the purge twice.
2. Read the record and the audit trail.

**Expected result**
- The second run leaves the visit unchanged and writes no second purge event. The
  purged flag means a second pass does no work.

### TC-DRT-015 — Purge timing is evaluated against UTC-stored timestamps
**Type:** Security · **Traces:** NFR-5.2, A5, §6

**Steps**
1. Inspect how eligibility is computed and how dates are presented.

**Expected result**
- Evaluated against UTC-stored values; presented in local site time.

---

## 4. Early purge (FR-10.7)

### TC-DRT-016 — Admin triggers an early purge on a named visit
**Type:** Positive · **Traces:** FR-10.7, §8-6

**Steps**
1. As A1, trigger an early purge for a data-deletion request on V1.

**Expected result**
- The same fields are removed immediately as in a scheduled purge; only the timing differs.

### TC-DRT-017 — Early purge requires explicit confirmation
**Type:** Positive · **Traces:** NFR-4.5, §4 (Early purge on request)

**Steps**
1. As A1, trigger the early purge and go no further.

**Expected result**
- An explicit confirmation step is required; dismissing it leaves the visit untouched,
  because the action is irreversible.

### TC-DRT-018 — Early purge is audited with the acting Admin
**Type:** Positive · **Traces:** FR-10.6, FR-10.7, §8-6

**Steps**
1. Complete an early purge and read the audit trail.

**Expected result**
- A *record purged* event records A1 as the acting party with a server timestamp.

### TC-DRT-019 — A non-Admin cannot trigger an early purge
**Type:** Security · **Traces:** §3, NFR-3.2, §8-7

**Steps**
1. As I1 and then S1, look for an early-purge action, then submit the request directly.

**Expected result**
- No action is offered and every direct request is refused server-side.

### TC-DRT-020 — An early-purged visit is not purged again by the scheduled job
**Type:** Boundary · **Traces:** FR-10.1, FR-10.7

**Steps**
1. Early-purge a visit, then let the scheduled job run after its 90-day boundary.

**Expected result**
- No second purge and no second audit event.

---

## 5. Irreversibility

### TC-DRT-021 — No role can prevent a scheduled purge
**Type:** Security · **Traces:** §3, FR-10.1, BR-10

**Steps**
1. As I1, S1 and A1, look for an opt-out, hold or exemption for a visit.

**Expected result**
- None exists for any role. The scheduled purge runs unattended and cannot be
  opted out of.

### TC-DRT-022 — No role can delay a scheduled purge
**Type:** Security · **Traces:** §3, FR-10.1

**Steps**
1. As A1, attempt to postpone the purge of a specific visit.

**Expected result**
- Refused; no such capability exists.

### TC-DRT-023 — No role can reverse a purge
**Type:** Security · **Traces:** §3, FR-10.1, §4

**Steps**
1. As A1, attempt to restore purged data by any route.

**Expected result**
- Refused. The purge is irreversible and the data is destroyed.

---

## 6. Purge auditing (FR-10.6)

### TC-DRT-024 — Every purge writes exactly one record purged event
**Type:** Positive · **Traces:** FR-10.6, FR-9.3, §8-11

**Steps**
1. Run a scheduled purge and an early purge, then read both trails.

**Expected result**
- Exactly one *record purged* event each, carrying event type, server timestamp,
  acting party and the visit reference.

### TC-DRT-025 — The scheduled purge records the system job as acting party
**Type:** Positive · **Traces:** FR-10.6, §3

**Steps**
1. Read the event from a scheduled purge.

**Expected result**
- The acting party is the system job, not a person. The scheduled purge has no human actor.

### TC-DRT-026 — The purge event restates none of the data it destroyed
**Type:** Security · **Traces:** FR-10.2, FR-10.6, §8-11

**Steps**
1. Inspect the *record purged* event, including its detail / notes attribute.

**Expected result**
- No candidate name, contact detail or ID digits. The purge is not defeated by its
  own audit entry.

### TC-DRT-027 — Audit events are never purged
**Type:** Positive · **Traces:** FR-9.4, BR-11, NFR-5.1, §6

**Steps**
1. After a purge, read the full audit trail for that visit.

**Expected result**
- Every event remains, readable and uneditable. Audit events are never purged and
  never deleted.

### TC-DRT-028 — Only Admin can view purge events
**Type:** Security · **Traces:** §3, FR-9.6

**Steps**
1. As I1 and S1, attempt to read the audit trail containing the purge event.

**Expected result**
- Refused server-side for both.

---

## 7. Consent notice (FR-10.3)

### TC-DRT-029 — The notice states the security purpose and the 90-day retention
**Type:** Positive · **Traces:** FR-10.3, §8-8

**Steps**
1. Open the check-in screen and read the consent / privacy notice.

**Expected result**
- It explains that a photograph is being taken for security purposes and will be
  retained for 90 days.

### TC-DRT-030 — Check-in cannot complete without the guard confirming the notice
**Type:** Negative · **Traces:** FR-10.3, §8-8

**Steps**
1. Capture a photograph but do not confirm the notice; attempt to complete check-in.

**Expected result**
- Blocked. The confirmation that the candidate was shown the notice is a precondition
  of check-in.

### TC-DRT-031 — The notice wording is configurable and not fixed here
**Type:** Open · **Traces:** O-4, §4 (Consent notice at check-in)

**Steps**
1. Change the configured wording and reopen the check-in screen.

**Expected result**
- The new wording displays with no behaviour change.
- **Blocked on O-4** — the exact text is reserved for internal legal / HR sign-off;
  this spec fixes the notice's purpose and placement, not its text.

---

## 8. Never storing full ID numbers (FR-10.4 / BR-9)

### TC-DRT-032 — No interface accepts more than 4 ID digits
**Type:** Security · **Traces:** FR-10.4, BR-9, §8-9

**Steps**
1. Inspect the registration form and every other capture point.
2. Submit more than 4 digits.

**Expected result**
- No input capable of holding a full ID number exists anywhere, and the over-long
  value is rejected or truncated to 4.

### TC-DRT-033 — No request payload or stored field holds more than 4 ID digits
**Type:** Security · **Traces:** FR-10.4, BR-9, §8-9

**Steps**
1. Submit a full ID number directly in a request payload.
2. Inspect the stored record, logs and any import path.

**Expected result**
- At most 4 digits are ever stored. There is nothing for a purge to remove beyond
  those four digits.

### TC-DRT-034 — No export column can carry an ID number
**Type:** Security · **Traces:** FR-10.4, FR-9.5, BR-9

**Steps**
1. As A1, export the visit log and inspect every column.

**Expected result**
- No ID proof column exists and no ID digits appear.

---

## 9. Photograph access policy (FR-10.5)

### TC-DRT-035 — An unauthenticated photograph request is refused
**Type:** Security · **Traces:** FR-10.5, §8-10

**Steps**
1. Request a visit's photograph while signed out.

**Expected result**
- Refused; no image is served.

### TC-DRT-036 — An interviewer cannot view a photograph on a visit they do not own
**Type:** Security · **Traces:** FR-10.5, NFR-3.3, §8-10

**Steps**
1. As I1, request the photograph for a visit registered by I2.

**Expected result**
- Refused server-side.

### TC-DRT-037 — No URL works without authorisation
**Type:** Security · **Traces:** FR-10.5, NFR-3.7, §8-10

**Steps**
1. Obtain a working image address as an authorised user.
2. Replay it while signed out and as an unpermitted user; try nearby or guessed addresses.

**Expected result**
- All refused. The image is never served via a public or guessable URL.

### TC-DRT-038 — Permitted roles can view photographs within their own visibility scope
**Type:** Positive · **Traces:** §3, FR-1.4, FR-9.1

**Steps**
1. As I1, view the photo on their own visit.
2. As S1 and A1, view photos on today's and historical visits.

**Expected result**
- I1 sees their own visits only; S1 and A1 see all.

### TC-DRT-039 — Photographs are excluded from the CSV export
**Type:** Security · **Traces:** FR-9.5, §4 (Photograph storage and access)

**Steps**
1. Export the visit log and inspect every cell.

**Expected result**
- No image data, reference, path or URL.

---

## 10. Downstream rendering

### TC-DRT-040 — The visit log renders purged visits as anonymised without implying data loss
**Type:** Positive · **Traces:** FR-10.2, §7

**Steps**
1. View a purged visit in the visit log.

**Expected result**
- Timing and state columns intact, identifying columns blank, presented as anonymised.

### TC-DRT-041 — The export tolerates purged visits
**Type:** Positive · **Traces:** FR-9.5, **AC-12** (partial), §7

**Steps**
1. Export a date range spanning the 90-day boundary.

**Expected result**
- Purged visits appear with retained fields present and identifying columns blank;
  the export does not fail or omit them.

### TC-DRT-042 — User accounts are outside the purge scope
**Type:** Positive · **Traces:** FR-10.1, FR-10.2

**Steps**
1. Run the purge and inspect all user accounts.

**Expected result**
- Every account is intact. The purge covers candidate data only.

### TC-DRT-043 — Purge job and image location are not fixed by this module
**Type:** Open · **Traces:** O-1, O-2, §6

**Steps**
1. Review where the purge job runs and where images physically live.

**Expected result**
- **Blocked on O-1 / O-2.** Only the retention and access policy is asserted.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-13 | TC-DRT-001, 005 |
| AC-12 (partial) | TC-DRT-034, 039, 041 |
| FR-10.1 | TC-DRT-001–004, 010–014, 021–023 |
| FR-10.2 | TC-DRT-005, 006, 007, 026, 040 |
| FR-10.3 | TC-DRT-029, 030 |
| FR-10.4 / BR-9 | TC-DRT-004, 032, 033, 034 |
| FR-10.5 | TC-DRT-003, 035, 036, 037, 038 |
| FR-10.6 | TC-DRT-018, 024, 025, 026 |
| FR-10.7 | TC-DRT-016, 017, 018, 019, 020 |
| BR-10 / D-7 | TC-DRT-001, 012, 021 |
| FR-9.4 / FR-9.5 / FR-9.6 / BR-11 | TC-DRT-027, 028, 039, 041 |
| §3 (roles) | TC-DRT-019, 021, 022, 023, 028, 038 |
| §7 (purged flag) | TC-DRT-008, 040 |
| NFR-3.2 / NFR-3.3 / NFR-3.7 | TC-DRT-019, 036, 037 |
| NFR-4.5 | TC-DRT-017 |
| NFR-5.1 / NFR-5.2 | TC-DRT-015, 027 |
| §8-1 … §8-11 | 001, 005, 003, 013, 014, 016/018, 019, 029/030, 032/033, 035/036/037, 024/026 |
| O-1 / O-2 / O-4 (open) | TC-DRT-043, 031 |
| Requirement gap | TC-DRT-009 |
