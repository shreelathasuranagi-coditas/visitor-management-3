# 06 — Photo storage

> Spec: [`../specifications/photo-storage/spec.md`](../specifications/photo-storage/spec.md) ·
> Tests: `../specifications/photo-storage/test-cases.md` · Phase 2
> Depends on: [00 Foundations](00-foundations.md) · Sole producer: [07 Check-in](07-check-in.md)

Owns the photograph end to end: live capture, validation, sanitisation, access-controlled storage,
authorised serving, and destruction at purge.

## Data

Owns the stored image file. Writes **`Visit.photo_ref`** only — a reference, never the bytes
(§7 implementation note). Holds the uncommitted capture draft transiently.

## Storage design (D-10)

Files live at `BE/photo_store/<uuid>.jpg` with a thumbnail alongside. **The directory is never
mounted statically.** The only way to read an image is:

```
GET /api/visits/{id}/photo?size=thumb|full
```

which authorises the requester against *that visit* before streaming bytes. The reference is not a
URL and implies no reachable address, so possession of it grants nothing (FR-10.5, NFR-3.7).

## Rules to enforce server-side

- **Live capture only.** No file-upload path exists — not hidden, not disabled, not on the server
  either. A check-in carrying an image that did not come from a live capture in that session is not
  accepted (FR-3.3, BR-2).
- **Validate type and size** — JPEG or PNG, 5 MB maximum — and reject with a clear message.
- **Strip all EXIF metadata** before storage (NFR-3.6). Re-encoding through Pillow both sanitises
  and normalises in one step.
- **Serving is authorised per request**, including dashboard thumbnails. An interviewer requesting
  another interviewer's photograph is denied (NFR-3.3, AC-10). No role can retrieve a purged image.
- **Drafts are discardable.** Unlimited retakes; only the image present at confirmation is stored;
  abandoned drafts are destroyed and never referenced.
- Photographs never appear in the CSV export, in any form (FR-9.5).
- Destruction at purge removes **every** copy, thumbnail included, and clears `photo_ref` so no
  dangling pointer remains.
- The whole capture-to-store path must fit inside the 10-second capture-to-confirm budget
  (NFR-2.4).

## Implementation steps

1. `services/photos.py` — `store(upload) -> ref` (validate, strip EXIF, write original and
   thumbnail), `open(ref, size)`, `destroy(ref)`.
2. `routers/gate.py` — the authorised serving route.
3. Add `BE/photo_store/` to `.gitignore`.

## UI

The camera capture sheet (`../design/components.md` §D), used by [07](07-check-in.md):
`navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` into a `<video>`
preview, `<canvas>.toBlob()` on capture, posted as multipart. Full-bleed modal, 72 px capture
button in the thumb zone, unlimited retakes.

**There is no `<input type="file">` anywhere in the codebase.** If the camera is denied or absent,
an explicit error panel appears with no bypass, no placeholder image and no fallback path — the
check-in simply cannot proceed (NFR-1.3, FR-3.6). Capture requires HTTPS or `localhost`;
`localhost:5173` qualifies, so development works unchanged.

## Tests — `test_photos.py`

- A non-image and an oversized image are both rejected.
- EXIF is absent from the stored file.
- `photo_store/` is not reachable as a static path.
- An interviewer is refused another interviewer's photograph; Security and Admin are served.
- After purge, no role can retrieve the image and `photo_ref` is null.

## Done when

An image can only enter through a live capture, only leave through an authorised request, and is
gone completely once purged.
