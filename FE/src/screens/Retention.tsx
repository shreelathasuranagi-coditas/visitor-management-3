/**
 * 11 (Part B) — Data retention (`/admin/retention`). Admin only.
 *
 * A quiet, informational page. It is **not** a control panel for the policy:
 * the 90-day rule is fixed by BR-10 and is not configurable in v1, so there is
 * no setting here to change it. The screen explains, reports, and offers
 * exactly one action.
 *
 * That action — early purge for a data-deletion request (FR-10.7) — is the most
 * destructive thing in the product and the only one that destroys data ahead of
 * schedule. It is gated harder than check-out: the Admin must type the
 * candidate's name exactly, and the confirm button stays disabled until it
 * matches. Deliberate friction, proportionate to an irreversible deletion.
 */

import { useEffect, useState } from 'react'

import { retention as retentionApi, visits as visitsApi } from '../lib/api'
import { formatDate, formatDateTime } from '../lib/time'
import type { RetentionSummary, Visit } from '../lib/types'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/Modal'
import { Field } from '../components/Field'
import { InlineAlert, Skeleton, useToast } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { SearchField } from '../components/SearchField'
import { StateBadge } from '../components/StateBadge'

export function Retention() {
  const toast = useToast()

  const [summary, setSummary] = useState<RetentionSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Visit[]>([])
  const [purging, setPurging] = useState<Visit | null>(null)

  useEffect(() => {
    retentionApi
      .summary()
      .then(setSummary)
      .catch((err: Error) => setError(err.message))
  }, [])

  useEffect(() => {
    if (!search.trim()) {
      setResults([])
      return
    }
    let cancelled = false
    visitsApi
      .log({ q: search, page_size: 10 })
      .then((res) => {
        // Already-purged visits are not candidates for an early purge.
        if (!cancelled) setResults(res.items.filter((v) => !v.is_purged))
      })
      .catch(() => {
        if (!cancelled) setResults([])
      })
    return () => {
      cancelled = true
    }
  }, [search])

  return (
    <div className="page retention">
      <div className="page-header">
        <h2 className="t-page-title">Data retention</h2>
      </div>

      {error ? (
        <InlineAlert tone="danger" assertive>
          {error}
        </InlineAlert>
      ) : null}

      <div className="card retention__policy">
        <Icon name="shield-check" size={24} />
        <p>
          Candidate photographs and personal details are permanently purged 90
          days after the visit date. An anonymised visit record is kept
          indefinitely: date, times, extensions, final state, interviewer and
          location. Every purge is written to the audit trail.
        </p>
      </div>

      <div className="retention__stats">
        <div className="card">
          <p className="t-overline">Purged to date</p>
          <p className="stat__value">
            {summary ? summary.purged_count : <Skeleton width={80} height={28} />}
          </p>
        </div>
        <div className="card">
          <p className="t-overline">Next scheduled purge</p>
          <p className="t-numeric">
            {summary ? formatDateTime(summary.next_run_at) : '—'}
          </p>
          {summary ? (
            <p className="t-caption">{summary.eligible_count} visits eligible</p>
          ) : null}
        </div>
      </div>

      <section className="retention__early">
        <h3 className="t-section-title">Early purge on request</h3>
        <p className="t-secondary">
          For a data-deletion request, purge one candidate&rsquo;s data ahead of
          the 90-day schedule.
        </p>

        <SearchField
          value={search}
          onChange={setSearch}
          label="Find a visit by candidate name or mobile number"
          placeholder="Find a visit by candidate name or mobile"
        />

        <ul className="retention__results">
          {results.map((visit) => (
            <li key={visit.id} className="retention__result">
              <div>
                <p className="t-body-strong">{visit.candidate_name}</p>
                <p className="t-secondary t-numeric">
                  {formatDate(visit.interview_date)} · {visit.interview_location}
                </p>
              </div>
              <StateBadge state={visit.state} size="sm" />
              <Button variant="danger" size="sm" onClick={() => setPurging(visit)}>
                Purge…
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {purging ? (
        <EarlyPurgeDialog
          visit={purging}
          onClose={() => setPurging(null)}
          onPurged={(name) => {
            setPurging(null)
            setSearch('')
            toast.show(`Candidate data purged for ${name}.`)
            retentionApi.summary().then(setSummary).catch(() => {})
          }}
        />
      ) : null}
    </div>
  )
}

function EarlyPurgeDialog({
  visit,
  onClose,
  onPurged,
}: {
  visit: Visit
  onClose: () => void
  onPurged: (name: string) => void
}) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const name = visit.candidate_name ?? ''
  // Exact match. The server checks it again — this is friction, not the control.
  const matches = typed === name

  const purge = async () => {
    setBusy(true)
    setError(null)
    try {
      await visitsApi.purge(visit.id, typed)
      onPurged(name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not purge.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConfirmDialog
      title={`Purge candidate data for ${name}?`}
      consequence="The visit's dates, times, extensions, state, interviewer and location are kept, and the purge is written to the audit trail."
      confirmLabel="Purge data"
      busy={busy}
      error={error}
      confirmDisabled={!matches}
      onCancel={onClose}
      onConfirm={() => void purge()}
    >
      <p>
        This permanently deletes their name, contact details, ID digits and
        photograph. It cannot be undone.
      </p>
      <Field label={`Type the candidate's name to confirm`}>
        {({ id }) => (
          <input
            id={id}
            className="control"
            value={typed}
            autoComplete="off"
            onChange={(e) => setTyped(e.target.value)}
          />
        )}
      </Field>
    </ConfirmDialog>
  )
}
