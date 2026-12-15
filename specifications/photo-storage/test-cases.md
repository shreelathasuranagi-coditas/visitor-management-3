# Photo capture and storage — Test Cases

> Derived from `specifications/photo-storage/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1, O-2 open), so no storage technology is assumed and
> no concrete image type or size limit is asserted — only that such limits exist and are
> enforced server-side.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, Performance, or Open.
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria.
- **Draft** — an uncommitted capture belonging to an in-progress check-in.

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2 (owner of V2), security S1, admin A1.
- V1 is `EXPECTED` and inside its check-in window; the gate device has a working camera
  unless a case says otherwise.

---

## 1. Live capture only (FR-3.3 / BR-2)

### TC-PHO-001 — The image is acquired from the device camera in the browser
**Type:** Positive · **Traces:** FR-3.3, D-6

**Steps**
1. As S1, begin check-in for V1 and capture a photograph.

**Expected result**
- The image comes from the device camera through the browser. No other capture
  mechanism is offered.

### TC-PHO-002 — No control exists to select or upload a pre-existing file
**Type:** Security · **Traces:** FR-3.3, BR-2, §8 derived

**Steps**
1. Inspect every control in the capture flow for a file chooser or upload path.

**Expected result**
- None exists.

### TC-PHO-003 — A check-in supplying an image not from a live capture is rejected server-side
**Type:** Security · **Traces:** FR-3.3, BR-2, NFR-3.2, §8 derived

**Steps**
1. Submit a check-in request directly, carrying an image that did not come from a live
   capture in that session.

**Expected result**
- Rejected. The restriction on image origin is a server-side contract, not a UI
  convention, so it cannot be bypassed by a direct request.
- V1 remains `EXPECTED` and no image is stored.

### TC-PHO-004 — No facial recognition or identity matching is performed
**Type:** Negative · **Traces:** §2.2, §6

**Steps**
1. Complete a capture and observe whether the image is matched against anything.

**Expected result**
- No facial recognition or automated identity matching occurs.

---

## 2. Camera unavailable (NFR-1.3)

### TC-PHO-005 — Denied camera permission produces a clear, actionable error
**Type:** Negative · **Traces:** NFR-1.3, §8 derived

**Steps**
1. Deny camera permission and begin capture.

**Expected result**
- Capture stops with a specific, actionable error explaining what happened and what the
  guard can do about it.
- No image is stored and V1 is unchanged.

### TC-PHO-006 — No camera present produces the same clear failure
**Type:** Negative · **Traces:** NFR-1.3

**Steps**
1. Begin capture on a device with no camera.

**Expected result**
- The same clear, actionable error. No silent failure.

### TC-PHO-007 — Permission revoked mid-flow is handled cleanly
**Type:** Boundary · **Traces:** NFR-1.3

**Steps**
1. Begin capture, then revoke camera permission before capturing.

**Expected result**
- A clear error; no partial state and no stored image.

### TC-PHO-008 — No placeholder image, file-picker fallback or false success
**Type:** Security · **Traces:** NFR-1.3, FR-3.6, BR-2

**Steps**
1. With the camera unavailable, observe every offered path.

**Expected result**
- No placeholder image is substituted, no file-picker fallback appears, and success is
  never reported.
- Because a photograph is mandatory, the check-in cannot proceed and the visit stays
  `EXPECTED`. The documented manual fallback applies if the gate cannot use the app
  at all.

---

## 3. Draft and retake (FR-3.4)

### TC-PHO-009 — A capture is held as an uncommitted draft
**Type:** Positive · **Traces:** FR-3.4, §5

**Steps**
1. Capture a photograph but do not confirm the check-in.
2. Inspect the Visit record.

**Expected result**
- No `photo reference` is set; the draft belongs only to the in-progress check-in.

### TC-PHO-010 — The guard can retake any number of times before confirming
**Type:** Positive · **Traces:** FR-3.4, §8 derived

**Steps**
1. Capture and discard repeatedly, then confirm.

**Expected result**
- Retake is available each time. Only the image present at confirmation is validated
  and stored.

### TC-PHO-011 — A discarded draft is destroyed and never retrievable
**Type:** Security · **Traces:** FR-3.4, §8 derived

**Steps**
1. Capture an image, discard it, capture another, and confirm.
2. Attempt to retrieve the discarded image by any route.

**Expected result**
- The discarded draft is destroyed, is not retrievable, and is referenced by no visit.

### TC-PHO-012 — An abandoned draft is discarded
**Type:** Boundary · **Traces:** FR-3.4, §4 (Draft and retake)

**Steps**
1. Capture an image, then leave the check-in flow without confirming.
2. Attempt to retrieve it; re-enter the flow.

**Expected result**
- The draft is discarded. It is not retrievable and does not reappear.

---

## 4. Validation and sanitisation (NFR-3.6)

### TC-PHO-013 — An image failing the type check is rejected
**Type:** Negative · **Traces:** NFR-3.6, §8 derived

**Steps**
1. Submit an image whose type falls outside the accepted set.

**Expected result**
- Rejected with a clear message and never stored.
- *The accepted type set is configuration dependent on O-1 / O-2 and is not asserted here.*

### TC-PHO-014 — An image exceeding the size limit is rejected
**Type:** Boundary · **Traces:** NFR-3.6, §8 derived

**Steps**
1. Submit an image larger than the accepted limit.

**Expected result**
- Rejected with a clear message and never stored.
- *The concrete limit is configuration and is not asserted here.*

### TC-PHO-015 — Type and size limits are enforced server-side
**Type:** Security · **Traces:** NFR-3.6, §4 (Validation and sanitisation)

**Steps**
1. Submit an oversized or wrong-typed image directly, bypassing any browser check.

**Expected result**
- Rejected by the server. Validation is not merely in the browser.

### TC-PHO-016 — Limits exist and are enforced, whatever their values
**Type:** Open · **Traces:** O-1, O-2, §6

**Steps**
1. Review the configured accepted types and size limits.

**Expected result**
- Limits are defined and enforced.
- **Blocked on O-1 / O-2** for the values themselves.

### TC-PHO-017 — EXIF metadata is stripped before storage
**Type:** Security · **Traces:** NFR-3.6, §8 derived

**Steps**
1. Capture or submit an image carrying EXIF data including device, GPS location and
   timestamp.
2. Inspect the stored object.

**Expected result**
- No EXIF metadata remains. What is persisted is the image content only, so device,
  location and timing information is not retained.

---

## 5. Storage and reference

### TC-PHO-018 — The validated image is written to access-controlled storage
**Type:** Positive · **Traces:** FR-3.5, FR-10.5, §7

**Steps**
1. Confirm a check-in.

**Expected result**
- The sanitised image is written to access-controlled object / file storage, and the
  returned reference is recorded on the Visit as its `photo reference`.

### TC-PHO-019 — The Visit record never holds image bytes
**Type:** Positive · **Traces:** §7 implementation note, §8 derived

**Steps**
1. Inspect the Visit record after check-in.

**Expected result**
- It contains a reference to the image and no image bytes.

### TC-PHO-020 — Possession of a reference alone grants no access
**Type:** Security · **Traces:** FR-10.5, NFR-3.7, §4 (Storage and reference)

**Steps**
1. Obtain a photo reference.
2. Attempt direct retrieval from storage using it, while signed out and as an
   unpermitted user.

**Expected result**
- Refused in both cases. Access is mediated so that holding a reference confers nothing.

### TC-PHO-021 — No address for an image can be derived or guessed from visit data
**Type:** Security · **Traces:** FR-10.5, NFR-3.7, §8 derived

**Steps**
1. Attempt to construct an image address from visit identifiers, candidate details or a
   neighbouring reference.

**Expected result**
- No derivable or guessable address works. The reference is not, and does not imply, a
  publicly reachable address.

---

## 6. Serving and entitlement (FR-10.5 / NFR-3.3)

### TC-PHO-022 — An unauthenticated image request is refused
**Type:** Security · **Traces:** FR-10.5, §8 derived

**Steps**
1. Request a stored photograph while signed out.

**Expected result**
- Refused; no image is served.

### TC-PHO-023 — An interviewer cannot view another interviewer's visit photograph
**Type:** Security · **Traces:** **AC-10**, NFR-3.3, FR-10.5, §8 derived

**Steps**
1. As I1, request the photograph for V2 by direct address.

**Expected result**
- Denied by the server.

### TC-PHO-024 — An interviewer can view the photograph on their own visit
**Type:** Positive · **Traces:** §3, FR-1.4, FR-9.1

**Steps**
1. As I1, view V1's photograph in their expected list and visit history.

**Expected result**
- Served successfully.

### TC-PHO-025 — Security and Admin can view photographs they are entitled to see
**Type:** Positive · **Traces:** §3, FR-2.2, FR-9.2, §8 derived

**Steps**
1. As S1, view a thumbnail on the gate dashboard and a photo in the visit log.
2. Repeat as A1 for any visit.

**Expected result**
- Served successfully for both roles, over HTTPS.

### TC-PHO-026 — Thumbnail requests are authorised like any other image request
**Type:** Security · **Traces:** FR-2.2, FR-10.5, §4 (Serving)

**Steps**
1. As I1, request the dashboard thumbnail for V2.

**Expected result**
- Refused. Entitlement is evaluated server-side on every request, thumbnails included.

### TC-PHO-027 — All image traffic is over HTTPS
**Type:** Security · **Traces:** NFR-3.1, §6

**Steps**
1. Inspect the transport of a served image.

**Expected result**
- Encrypted channel.

### TC-PHO-028 — Photographs are excluded from CSV export for all roles
**Type:** Security · **Traces:** FR-9.5, §3, §8 derived

**Steps**
1. As A1, export the visit log and inspect every cell.

**Expected result**
- No image data, reference, path, URL or thumbnail.

---

## 7. Retention and destruction (FR-10.1 / FR-10.7)

### TC-PHO-029 — The scheduled purge permanently destroys the photograph at 90 days
**Type:** Positive · **Traces:** **AC-13**, FR-10.1, BR-10, §8 derived

**Preconditions:** A visit whose interview date is 90 days past, with a stored photograph.

**Steps**
1. Run the scheduled purge.
2. Attempt to retrieve the image by every route.

**Expected result**
- The image no longer exists and is unretrievable.

### TC-PHO-030 — Every copy is destroyed, including derived thumbnails
**Type:** Security · **Traces:** FR-10.1, §4 (Retention and destruction)

**Steps**
1. After purge, attempt to retrieve any derived thumbnail or alternative rendition.

**Expected result**
- All copies the storage held are destroyed; none remains.

### TC-PHO-031 — The photo reference is cleared so no dangling pointer remains
**Type:** Positive · **Traces:** FR-10.1, FR-10.2, §8 derived

**Steps**
1. After purge, inspect the Visit record.

**Expected result**
- `photo reference` is cleared; no visit points at destroyed content.

### TC-PHO-032 — No role, including Admin, can retrieve a purged image
**Type:** Security · **Traces:** §3, FR-10.1, §8 derived

**Steps**
1. As I1, S1 and A1, attempt retrieval by every route after purge.

**Expected result**
- All refused. Destruction is permanent and irreversible for every role.

### TC-PHO-033 — The anonymised visit record survives without the photograph
**Type:** Positive · **Traces:** **AC-13**, FR-10.2, §8 derived

**Steps**
1. View the purged visit in the visit log.

**Expected result**
- Timing, state, extensions, interviewer and location remain; no photograph is shown.

### TC-PHO-034 — An Admin early purge destroys the photograph the same way
**Type:** Positive · **Traces:** FR-10.7, §8 derived

**Steps**
1. As A1, trigger an early purge on V1.
2. Attempt to retrieve the image.

**Expected result**
- Destroyed and unretrievable, identically to the scheduled purge; only the timing differs.

### TC-PHO-035 — The purge outcome is recorded in the audit trail
**Type:** Positive · **Traces:** FR-10.6, FR-9.3

**Steps**
1. After a purge, read the audit trail as A1.

**Expected result**
- A *record purged* event covers the photograph destruction. The event is written by
  the retention module, not this one.

### TC-PHO-036 — The purged flag is set by the retention module, not here
**Type:** Positive · **Traces:** §5

**Steps**
1. Trace which module sets the Visit `purged flag`.

**Expected result**
- Set by `data-retention`. This module writes only the `photo reference`.

---

## 8. Check-in integration and performance

### TC-PHO-037 — A check-in with no captured image cannot be completed
**Type:** Negative · **Traces:** **AC-2**, FR-3.6, BR-2

**Steps**
1. Reach the confirmation step with no captured image and attempt to confirm.

**Expected result**
- Blocked, with a message stating that a photograph is required.

### TC-PHO-038 — A captured image is visible on the dashboard row after confirmation
**Type:** Positive · **Traces:** **AC-3**, FR-2.2

**Steps**
1. Complete check-in with a photograph and view the Inside list.

**Expected result**
- The photo thumbnail appears on the row.

### TC-PHO-039 — Capture through storage fits inside the 10-second budget
**Type:** Performance · **Traces:** NFR-2.4, §8 derived

**Steps**
1. On a gate phone or tablet, time from pressing capture to confirmed check-in,
   covering capture, validation, sanitisation and storage.

**Expected result**
- Under 10 seconds in total.

### TC-PHO-040 — Capture works on a gate phone or tablet in portrait
**Type:** Positive · **Traces:** NFR-1.2

**Steps**
1. Perform capture, retake and confirm on a phone in portrait orientation.

**Expected result**
- All steps are usable at that size and orientation.

### TC-PHO-041 — No full ID number or EXIF data is ever held by this module
**Type:** Security · **Traces:** §5, BR-9, NFR-3.6

**Steps**
1. Inspect everything this module stores — the image object and the reference.

**Expected result**
- No image bytes inside the Visit record, no full ID numbers, and no EXIF metadata.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-2 | TC-PHO-037 |
| AC-3 | TC-PHO-038 |
| AC-10 | TC-PHO-023 |
| AC-12 | TC-PHO-028 |
| AC-13 | TC-PHO-029, 033 |
| FR-3.3 / BR-2 | TC-PHO-001, 002, 003 |
| FR-3.4 | TC-PHO-009, 010, 011, 012 |
| FR-3.5 | TC-PHO-018 |
| FR-3.6 | TC-PHO-008, 037 |
| FR-2.2 | TC-PHO-025, 026, 038 |
| FR-9.1 / FR-9.2 | TC-PHO-024, 025 |
| FR-9.5 | TC-PHO-028 |
| FR-10.1 / BR-10 | TC-PHO-029, 030, 031, 032 |
| FR-10.2 | TC-PHO-031, 033 |
| FR-10.5 | TC-PHO-018, 020, 021, 022, 023, 026 |
| FR-10.6 | TC-PHO-035 |
| FR-10.7 | TC-PHO-034 |
| §7 (reference only) | TC-PHO-019, 041 |
| §3 (roles) | TC-PHO-024, 025, 032 |
| §2.2 (no recognition) | TC-PHO-004 |
| NFR-1.2 | TC-PHO-040 |
| NFR-1.3 | TC-PHO-005, 006, 007, 008 |
| NFR-2.4 | TC-PHO-039 |
| NFR-3.1 | TC-PHO-027 |
| NFR-3.2 | TC-PHO-003, 015 |
| NFR-3.3 | TC-PHO-023, 026 |
| NFR-3.6 | TC-PHO-013, 014, 015, 017, 041 |
| NFR-3.7 | TC-PHO-020, 021 |
| D-6 | TC-PHO-001 |
| O-1 / O-2 (open) | TC-PHO-016 |
