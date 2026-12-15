# Export — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

Export gives Admin a way to take the visit log out of the system as a CSV file for reporting and for answering questions about who was in the building (§1.2, §1.3, D-9). It is deliberately narrow: it serialises exactly the visit log the Admin has already filtered, and it carries no photographs and no ID proof digits (FR-9.5).

The module owns the permission boundary, the contents of the file, and the interaction between an export and records whose candidate data has been purged. It does not own filtering — that is `visit-log` — and it does not export the audit trail, which the requirement does not provide for.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-9.5 | Exports the filtered visit log to CSV for Admin, with no photographs and no ID proof digits |
| FR-9.1 | Consumes the visit log's date-range, state and interviewer filters and search as the export's scope |
| FR-9.2 | Draws the exportable columns from the per-visit log fields, including total time on premises |
| FR-10.2 | Exports purged visits as their retained anonymised record, with identifying columns blank |
| FR-10.4 | Never emits a full ID number, and never the stored last 4 digits either |
| FR-10.5 | Never embeds, attaches or links a photograph in the export |
| NFR-5.2 | Emits times that originate in UTC, presented in local site time |
| NFR-3.2 | Enforces the Admin-only restriction server-side, not by hiding the button |
| §3 | Implements the "Export visit log to CSV" matrix row: Interviewer ✘, Security ✘, Admin ✔ |
| AC-12 | An Admin filters by date range and exports CSV containing visit and timing data and no photographs or ID digits |
| BR-9 | Upholds "full ID numbers are never stored" by exporting no ID identifier at all |
| D-9 | Delivers the CSV export half of the v1 reporting decision |
| O-1 | Leaves the technology stack, including how the file is produced and delivered, undecided |

## 3. Roles and permissions

The §3 permission matrix row "Export visit log to CSV" is unambiguous:

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Export visit log to CSV | ✘ | ✘ | ✔ |

- **Admin only.** Security can view the full visit log but cannot export it; Interviewers can neither export nor widen their own-visits-only scope.
- The restriction is enforced server-side on every request, never by hiding the control (NFR-3.2). A non-Admin requesting the export endpoint directly is refused, as is any attempt to reach it by a guessed or shared identifier (NFR-3.7).
- Because only Admin may export and Admin sees all visits (§3), no per-interviewer scoping applies to an export; the scope is simply the filter set the Admin applied.

Whether an export should itself be recorded is not specified: FR-9.3's list of audited events does not include export. This specification therefore does not assert that exports are audited, and flags it as a gap for the requirement owner rather than deciding it.

## 4. Functional behaviour

### 4.1 Scope of an export

The Admin applies filters in the visit log — date range, state, interviewer — and may also have a candidate name or mobile search active (FR-9.1). Export serialises **exactly that filtered, searched result set**, in the same order the log presents it (FR-9.5). It never silently widens the set to all visits and never narrows it to the visible page. If the filter set is empty of results, the export produces a file with headers and no data rows rather than failing.

### 4.2 The file

The output is CSV (FR-9.5): a header row naming the columns, then one row per visit. Times are rendered in local site time, consistent with the rest of the system, while remaining UTC at rest (NFR-5.2, A5). The mechanism of generation and delivery — synchronous download, generated file, or otherwise — depends on the undecided technology stack and hosting (O-1, O-2) and is not fixed here.

### 4.3 Exclusions

The export **does not include photographs or ID proof digits** (FR-9.5). This is absolute and applies to every form the data might take: no image bytes, no photo reference, no link or path to stored imagery, and no ID proof last-4 value. Photographs remain accessible only to authenticated users permitted to view that visit, through the application (FR-10.5); an export must not become a side channel around that control. Full ID numbers are never stored anywhere in the first place (FR-10.4, BR-9), so they cannot appear.

### 4.4 Purged and anonymised records

A visit older than 90 days has had candidate name, mobile, email, ID proof type and digits, and photograph permanently purged, while an anonymised record is retained indefinitely: visit ID, date, scheduled and actual times, extensions used, final state, interviewer and location (FR-10.1, FR-10.2). Such visits are **not excluded** from an export whose filters select them — their retained fields are precisely what the anonymised record exists for. They appear with identifying columns blank, so an export spanning the 90-day boundary mixes identified and anonymised rows, and a row's blank name is a purge, not a data error. Export never un-purges, reconstructs or infers candidate identity, and never triggers a purge of its own; purge is owned by `data-retention` (FR-10.1, FR-10.7).

## 5. Data touched

Read-only over **Visit**, and over **User** to resolve the interviewer's name. Nothing is written.

### 5.1 Columns the CSV may contain

Drawn from the visit log's per-visit fields (FR-9.2) and the anonymised record's retained fields (FR-10.2):

- Visit ID
- Candidate name *(blank for purged records)*
- Interview date
- Scheduled start time
- Scheduled / expected end time
- Effective end time
- Interview location / room
- Position / role applied for *(blank for purged records, being candidate detail)*
- Interviewer name
- Actual check-in time *(blank where the visit never arrived)*
- Actual check-out time *(blank where the visit never arrived or is still inside)*
- Extensions used (0–2)
- Final state
- Total time on premises *(derived; blank where check-in or check-out is absent)*

Candidate mobile and email are registration contact details, purged at 90 days (FR-10.1). The requirement describes the export only as "visit and timing data" (FR-9.5) and does not list them among the log's displayed fields (FR-9.2); including contact details in an exportable file is therefore not established by the requirement and is left as a decision for the requirement owner rather than assumed here.

### 5.2 Columns the CSV must NOT contain

- **Photographs** — no image data, no photo reference, no URL, path or thumbnail (FR-9.5, FR-10.5).
- **ID proof last 4 digits** — explicitly excluded (FR-9.5).
- **Full ID proof numbers** — never captured or stored at all (FR-10.4, BR-9).
- Any value from which a purged candidate could be re-identified (FR-10.2).
- Password hashes or any other **User** credential field (§7).
- Audit trail content: FR-9.5 covers the visit log only; the audit trail is viewed in-app by Admin (FR-9.6) and no export of it is specified.

## 6. Rules and constraints

- Export is Admin-only, enforced server-side (§3, NFR-3.2, FR-9.5).
- The export set equals the active visit-log filter and search set, unmodified (FR-9.1, FR-9.5).
- Photographs and ID proof digits must never appear, in any representation (FR-9.5, FR-10.5, BR-9).
- Purged visits are exported as their anonymised record with identifying columns blank; export neither restores nor reconstructs purged data (FR-10.2).
- Export is strictly read-only: it changes no visit state, creates no state change, and alters no retention timing (FR-9.3 lists no export-related state change).
- Audit records are not exportable through this module and remain non-editable and non-deletable regardless (FR-9.4, BR-11).
- All exported times derive from server-set timestamps, stored UTC, presented in local site time (NFR-3.4, NFR-5.2).
- Traffic carrying the file is over HTTPS (NFR-3.1).
- Open items: the technology stack, so file generation and delivery mechanics are undecided (O-1); hosting, which affects where a generated file would live (O-2). Also unresolved in the requirement itself and deliberately not decided here: whether an export is an audited event (absent from FR-9.3's list) and whether candidate contact details belong in the file (§5.1 above).

## 7. Dependencies on other modules

- `visit-log` — supplies the filtered, searched, ordered result set and the per-visit field definitions this module serialises.
- `auth` — authenticated session and the Admin role check.
- `users` — resolves interviewer names for the export.
- `visits` — the underlying visit record and its states and timestamps.
- `data-retention` — determines which records are purged and therefore which rows export as anonymised.
- `photo-storage` — holds the photographs that this module must never reference or emit.
- `audit-trail` — out of scope for export; viewed in-app by Admin only.

## 8. Acceptance criteria

Restated from §9:

- **AC-12** An Admin filters the visit log by date range and exports CSV; the file contains visit and timing data and no photographs or ID digits.

Derived and testable:

- **EX-1** An Admin can trigger a CSV export from the visit log; Security and Interviewer have no such action (§3, FR-9.5).
- **EX-2** A direct export request made as Security or as an Interviewer is refused server-side, not merely hidden (NFR-3.2, FR-9.5).
- **EX-3** The exported rows correspond exactly to the Admin's active date-range, state and interviewer filters and any active name or mobile search — no more, no fewer (FR-9.1, FR-9.5).
- **EX-4** An export whose filters match nothing yields a header-only file rather than an error (FR-9.5).
- **EX-5** The file contains no image data, photo reference, path or URL of any kind (FR-9.5, FR-10.5).
- **EX-6** The file contains no ID proof digits and no ID proof number in any column (FR-9.5, FR-10.4, BR-9).
- **EX-7** Exported rows carry visit and timing data: date, scheduled start and end, actual check-in and check-out, extensions used, final state, total time on premises, interviewer and location (FR-9.2, FR-9.5).
- **EX-8** Exported times match what the visit log displays, in local site time (NFR-5.2).
- **EX-9** An export whose date range includes visits older than 90 days includes those visits with their timing, state, extensions, interviewer and location present and candidate-identifying columns blank (FR-10.2).
- **EX-10** Performing an export changes no visit state and alters no stored record (FR-9.3, FR-9.5).
