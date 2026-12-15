# Photo Storage — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

Every check-in must be accompanied by a photograph taken live at the gate (BR-2). This module owns that image end to end: capturing it from the device camera in the browser, allowing a retake before it is committed, validating and sanitising it, placing it in access-controlled storage, serving it only to users entitled to view that visit, and destroying it when the retention period expires. The Visit record holds only a reference to the stored image, never the image bytes (§7 implementation note). The module supports the success criterion that every check-in has a photograph captured at the gate (§1.3) while keeping the photograph a protected personal-data asset (FR-10.5, FR-10.1).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-3.3 | Captures the photograph live from the device camera in the browser; no file-upload path exists. |
| FR-3.4 | Holds the captured image as a discardable draft so the guard can retake before confirming. |
| FR-10.5 | Stores images in access-controlled storage, serves them only to authenticated, entitled users, and never via a public or guessable URL. |
| NFR-3.6 | Validates image type and size and strips EXIF metadata before storage. |
| NFR-1.3 | Degrades with a clear, actionable error when camera permission is denied or no camera is available. |
| §7 | Image bytes live in access-controlled object / file storage; the Visit holds only a photo reference. |
| FR-10.1 | Permanently destroys the stored photograph 90 days after the visit date as part of the scheduled purge. |
| FR-10.6 | Supplies the photo-destruction outcome that the purge event records in the audit trail. |
| FR-10.7 | Destroys a specific candidate's photograph on an Admin-triggered early purge. |
| BR-2 | Guarantees that the only image that can be attached to a check-in is one taken live at the gate. |
| BR-10 | Photographs are purged 90 days after the visit date. |
| AC-13 | After 90 days the visit has no photograph while the anonymised record remains. |
| D-6 | Browser camera capture on a responsive web app is the only capture mechanism. |
| NFR-3.7 | Protects image access against insecure direct object reference. |
| O-1 | Image storage technology is undecided; this specification names no storage technology. |
| O-2 | Hosting environment affects image storage design and is undecided. |

## 3. Roles and permissions

- **Security** — captures photographs during check-in and views the photo thumbnail of any of today's visitors on the gate dashboard and in the visit log (§3, FR-2.2, FR-9.1).
- **Admin** — views photographs for any visit, and may trigger an early purge that destroys a candidate's photograph (§3, FR-10.7).
- **Interviewer** — views photographs only for their own visits, in their own expected list and visit history (§3, FR-1.4, FR-9.1, NFR-3.3).
- **No role** — including Admin — can retrieve a photograph after it has been purged (FR-10.1).

Every image request is authorised server-side against the requesting user's permission to view that specific visit (NFR-3.2, NFR-3.3, FR-10.5). Photographs are excluded from CSV export for all roles (FR-9.5).

## 4. Functional behaviour

**Live capture only.** The image is acquired from the device camera through the browser at the moment of check-in (FR-3.3, D-6). The module exposes no path to select, upload or otherwise supply a pre-existing image file, and a check-in carrying an image that did not come from a live capture in that session is not accepted (FR-3.3, BR-2). This is a behavioural contract, not a UI convention: the restriction holds on the server side as well, so it cannot be bypassed by a direct request (NFR-3.2).

**Camera unavailable.** If camera permission is denied, revoked, or no camera is present on the device, capture stops with a clear, actionable error explaining what happened and what the guard can do about it (NFR-1.3). The module never substitutes a placeholder image, never offers a file-picker fallback, and never reports success. Because a photograph is mandatory (FR-3.6, BR-2), the check-in cannot proceed and the visit remains `EXPECTED`; the documented manual fallback applies if the gate cannot use the app at all (NFR-4.2).

**Draft and retake.** A captured image is held as an uncommitted draft belonging to the in-progress check-in. The guard may discard it and capture again any number of times before confirming (FR-3.4). Only the image present at confirmation is validated and stored; discarded drafts are destroyed and never become retrievable or referenced by any visit. A draft that is abandoned because the guard leaves the flow is likewise discarded.

**Validation and sanitisation.** Before the image is stored, its type and size are validated against accepted limits, and the image is rejected with a clear message if it fails (NFR-3.6). All EXIF metadata — which may carry device, location and timing information — is stripped, so what is persisted is the image content only (NFR-3.6). The accepted types and size limits are a configuration decision that depends on the undecided stack and hosting choices (O-1, O-2); this specification requires that such limits exist and are enforced server-side, not merely in the browser.

**Storage and reference.** The validated, sanitised image is written to access-controlled object / file storage, and the storage returns a reference that the check-in records on the Visit as its `photo reference` (§7 implementation note, FR-3.5). The Visit record never holds the image bytes. Storage must not be reachable without authorisation, and the reference must not be, or imply, a publicly reachable or guessable address (FR-10.5, NFR-3.7). Where the storage technology allows direct retrieval, access must be mediated so that possession of a reference alone grants nothing.

**Serving.** A photograph is served only to an authenticated user whose role and relationship to the visit entitle them to see that visit (FR-10.5, §3, NFR-3.3). Entitlement is evaluated server-side on every request, including thumbnail requests from the gate dashboard (FR-2.2) and full views from the visit log (FR-9.2). An Interviewer requesting another interviewer's visit photograph by direct address is denied (NFR-3.3, AC-10). All image traffic is over HTTPS (NFR-3.1). Photographs are never included in CSV exports (FR-9.5).

**Retention and destruction.** Ninety days after the visit date, the scheduled purge permanently destroys the stored photograph along with the candidate's personal details, and clears the photo reference on the Visit so that no dangling pointer remains (FR-10.1, BR-10). Destruction is permanent and applies to every copy the storage holds, including any derived thumbnail; after purge no role can retrieve the image (FR-10.1, AC-13). The anonymised visit record survives without it (FR-10.2). The same destruction runs when an Admin triggers an early purge for a specific candidate (FR-10.7). The purge outcome is recorded in the audit trail by the retention module (FR-10.6, FR-9.3).

**Performance.** Capture, validation, sanitisation and storage must fit inside the 10 seconds allowed from photo capture to confirmed check-in (NFR-2.4) on a gate phone or tablet (NFR-1.2).

## 5. Data touched

Owns: the stored image object for each check-in, held in access-controlled object / file storage outside the Visit record (§7 implementation note).

Writes, on the Visit record: the `photo reference` — set at check-in, cleared at purge. The `purged flag` is set by the retention module, not here.

Reads: the visit identity and its entitlement context (interviewer, state) needed to authorise a view request.

Holds transiently: the uncommitted capture draft, which exists only for the duration of an in-progress check-in and is destroyed on retake, abandonment or confirmation.

Never holds: image bytes inside the Visit record, full ID numbers, or EXIF metadata from the captured image (§7, BR-9, NFR-3.6).

## 6. Rules and constraints

- The only acceptable source of a check-in photograph is a live browser camera capture at the gate; uploading a pre-existing file is not permitted (FR-3.3, BR-2).
- The restriction on image origin is enforced server-side, not by the interface alone (NFR-3.2).
- A capture may be retaken freely before confirmation, and only the confirmed image is stored (FR-3.4).
- Camera permission denial or absence produces a clear, actionable error and never a silent failure or a photo-less check-in (NFR-1.3, FR-3.6).
- Every image is validated for type and size and stripped of EXIF metadata before being stored (NFR-3.6).
- Images are stored in access-controlled storage and are never exposed through a public or guessable URL (FR-10.5).
- Every image request is authorised server-side against the requester's permission to view that visit; a reference alone confers no access (FR-10.5, NFR-3.2, NFR-3.3, NFR-3.7).
- Interviewers may view photographs only for their own visits (§3, NFR-3.3).
- The Visit record holds a reference only, never the image bytes (§7 implementation note).
- Photographs are permanently destroyed 90 days after the visit date, and on an Admin-triggered early purge; destruction is irreversible for every role (FR-10.1, FR-10.7, BR-10).
- Purging the image clears the photo reference so no visit points at destroyed content (FR-10.1, FR-10.2).
- Photographs are never included in CSV export (FR-9.5).
- All image traffic is over HTTPS (NFR-3.1).
- No facial recognition or automated identity matching is performed on the photograph (§2.2).
- Image storage technology and hosting environment are undecided (O-1, O-2); accepted image types and size limits follow from that decision and are deliberately not fixed here.

## 7. Dependencies on other modules

- **check-in** — the only producer of photographs; invokes capture, retake and storage, and records the returned reference on the visit.
- **visits** — owns the Visit record that carries the photo reference.
- **auth** — authenticates the requester and supplies the role used to authorise every capture and view.
- **security-dashboard** — requests photo thumbnails for rows in today's lists; those requests are authorised like any other image request.
- **visit-log** — displays the photograph for visits a user is entitled to see, and shows nothing once the visit is purged.
- **data-retention** — triggers permanent destruction of the photograph at 90 days and on an Admin early purge, and owns the purged flag.
- **scheduler** — runs the scheduled purge job that invokes that destruction.
- **audit-trail** — records the purge event covering photograph destruction.
- **export** — excludes photographs from the CSV export.
- **users** — supplies the role and account state used in entitlement decisions.

## 8. Acceptance criteria

Restated from §9:

- **AC-13** A visit dated more than 90 days ago has no candidate name, contact details, ID digits or photograph; the anonymised timing record remains and the purge is recorded in the audit trail — this module is responsible for the photograph no longer existing or being retrievable.
- **AC-2** and **AC-3** depend on this module: a check-in with no captured image cannot be completed, and a captured image is visible on the dashboard row after confirmation.
- **AC-12** The CSV export of a filtered visit log contains no photographs.

Derived from the requirements this module covers:

- The check-in flow offers no control for choosing an existing image file, and a check-in request supplying an image not produced by a live capture is rejected server-side (FR-3.3, BR-2).
- Retaking a photo before confirmation replaces the draft, and the discarded draft is not retained or retrievable afterwards (FR-3.4).
- Denying camera permission produces a specific, actionable error message, stores no image, and leaves the visit unchanged (NFR-1.3).
- An image failing the accepted type or size check is rejected with a clear message and never stored (NFR-3.6).
- A stored image carries no EXIF metadata, verified by inspecting the stored object (NFR-3.6).
- A stored photograph cannot be retrieved without authentication, and no address for it can be derived or guessed from visit data (FR-10.5, NFR-3.7).
- An Interviewer requesting the photograph of another interviewer's visit by direct address is denied by the server (NFR-3.3, FR-10.5).
- Security and Admin can view the photograph of a visit they are entitled to see, over HTTPS (FR-2.2, FR-9.2, NFR-3.1).
- The Visit record contains a reference to the image and no image bytes (§7 implementation note).
- After the 90-day purge, or an Admin-triggered early purge, the image is unretrievable by every role including Admin, and the visit's photo reference is cleared while the anonymised record remains (FR-10.1, FR-10.2, FR-10.7, BR-10).
- Capture through storage completes fast enough for the whole photo-to-confirmed-check-in step to stay within 10 seconds (NFR-2.4).
