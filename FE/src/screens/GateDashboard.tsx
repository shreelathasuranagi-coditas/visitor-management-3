/**
 * 05 — Security gate dashboard (`/gate`), with the check-out overlay (07) and
 * the visit detail drawer (09) on top of it.
 *
 * One question above all: **who is in the building right now.** Everything on
 * this screen is subordinate to that, which is why Inside is first and is the
 * one group that cannot be collapsed (FR-2.3).
 *
 * Grouping, ordering and pinning all arrive already decided from the server
 * (plan §5), so this screen renders them rather than re-deriving them — that is
 * what makes every client agree about who is inside.
 *
 * The automatic refresh (FR-2.6) preserves scroll position, in-progress search
 * text and any open overlay, and never moves focus. See `lib/poll.ts`.
 */

import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { gate } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useConfig, usePollInterval } from '../lib/config'
import { usePolling, useTick } from '../lib/poll'
import { ROLE_CAPABILITIES } from '../lib/states'
import { formatDate, formatTime, timeOnPremises } from '../lib/time'
import type { Visit } from '../lib/types'
import { Button, DisabledAction } from '../components/Button'
import { Avatar } from '../components/Avatar'
import { ConfirmDialog } from '../components/Modal'
import {
  EmptyState,
  OfflineBanner,
  RowSkeletons,
  useToast,
} from '../components/Feedback'
import { GroupSection } from '../components/GroupSection'
import { OverstayBanner } from '../components/OverstayBanner'
import { SearchField } from '../components/SearchField'
import { StatStrip } from '../components/StatStrip'
import { VisitorRow } from '../components/VisitorRow'
import { VisitDetailDrawer } from '../components/VisitDetailDrawer'

export function GateDashboard({
  search,
  onSearchChange,
}: {
  search: string
  onSearchChange: (next: string) => void
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const interval = usePollInterval()
  // The grace window is configuration, not a literal (D-12, BR-3). The server
  // decides it on the request; this is only what the row offers.
  const { grace_minutes: graceMinutes } = useConfig()
  // Re-render each minute so a row's "Opens 15:00" becomes "Check in" on time
  // without waiting for the next poll.
  useTick(30_000)

  const fetcher = useCallback(
    () => gate.dashboard(search ? { q: search } : {}),
    [search],
  )
  const { data, loading, error, refresh } = usePolling(fetcher, interval)

  const [selected, setSelected] = useState<Visit | null>(null)
  const [checkingOut, setCheckingOut] = useState<Visit | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [acknowledging, setAcknowledging] = useState(false)

  const role = user?.role ?? 'SECURITY'
  const canAct = role === 'SECURITY' || role === 'ADMIN'

  const overstays = useMemo(
    () => (data?.inside ?? []).filter((v) => v.state === 'OVERSTAY'),
    [data],
  )

  const total =
    (data?.inside.length ?? 0) +
    (data?.expected.length ?? 0) +
    (data?.completed.length ?? 0)

  const confirmCheckOut = async () => {
    if (!checkingOut) return
    setBusy(true)
    setActionError(null)
    try {
      await gate.checkOut(checkingOut.id)
      const name = checkingOut.candidate_name ?? 'The visitor'
      const onPremises = timeOnPremises(
        checkingOut.actual_check_in_time,
        new Date().toISOString(),
      )
      setCheckingOut(null)
      setSelected(null)
      await refresh()
      toast.show(
        `${name} checked out at ${formatTime(new Date().toISOString())}${
          onPremises ? ` · ${onPremises} on premises` : ''
        }.`,
      )
    } catch (err) {
      // The client never assumes success; a refusal re-reads the list so the
      // guard sees the real state (for instance, another guard got there first).
      setActionError(err instanceof Error ? err.message : 'Check-out failed.')
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  const acknowledge = async () => {
    const first = overstays[0]
    if (!first) return
    setAcknowledging(true)
    try {
      await gate.acknowledgeOverstay(first.id)
      await refresh()
    } catch (err) {
      toast.show(
        err instanceof Error ? err.message : 'Could not acknowledge.',
        'danger',
      )
    } finally {
      setAcknowledging(false)
    }
  }

  /** The action slot for one row — exactly what the state and role permit. */
  const actionFor = (visit: Visit) => {
    if (!canAct) return null

    if (visit.state === 'EXPECTED') {
      // Before the window opens, the reason replaces the button rather than
      // disabling it silently (FR-3.7, AC-4). The server re-checks this at the
      // moment of confirmation regardless — this is an affordance, not a rule.
      const opensAt =
        new Date(visit.scheduled_start_time).getTime() - graceMinutes * 60_000
      const open = Date.now() >= opensAt
      return open ? (
        <Button
          variant="primary"
          size="lg"
          onClick={() => navigate(`/gate/check-in/${visit.id}`)}
        >
          Check in
        </Button>
      ) : (
        <DisabledAction
          label="Check in"
          reason={`Opens ${formatTime(new Date(opensAt).toISOString())}`}
        />
      )
    }

    if (ROLE_CAPABILITIES.canCheckOut(role, visit.state)) {
      return (
        <Button size="lg" onClick={() => setCheckingOut(visit)}>
          Check out
        </Button>
      )
    }

    // Terminal states: nothing at all.
    return null
  }

  const resultMessage = search
    ? `${total} of today's visitors match “${search}”`
    : undefined

  return (
    <div className="page gate">
      {error ? <OfflineBanner message={error} /> : null}

      <div className="page-header">
        <div>
          <h2 className="t-page-title">Today at the gate</h2>
          <p className="t-secondary t-numeric">
            {formatDate(data?.date ?? new Date().toISOString())}
          </p>
        </div>
        <div className="spacer" />
        <SearchField
          value={search}
          onChange={onSearchChange}
          label="Search today's visitors by name or mobile number"
          placeholder="Search name or mobile"
          resultMessage={resultMessage}
        />
      </div>

      <StatStrip
        inside={data?.stats.inside ?? null}
        expected={data?.stats.expected ?? null}
        overstays={data?.stats.overstays ?? null}
      />

      <OverstayBanner
        count={overstays.length}
        onAcknowledge={canAct ? acknowledge : undefined}
        acknowledgedBy={overstays[0]?.overstay_acknowledged_by_name}
        acknowledgedAt={overstays[0]?.overstay_acknowledged_at}
        busy={acknowledging}
      />

      {loading ? (
        <RowSkeletons count={4} />
      ) : total === 0 ? (
        <EmptyState icon="calendar" headline="Nothing scheduled today.">
          Registrations made by interviewers appear here automatically.
        </EmptyState>
      ) : (
        <>
          {/* Inside first, never collapsible. */}
          <GroupSection
            title="Inside"
            count={data?.inside.length ?? 0}
            note={`${data?.stats.inside ?? 0} people in the building right now`}
            collapsible={false}
            live
          >
            {data?.inside.map((visit) => (
              <VisitorRow
                key={visit.id}
                visit={visit}
                action={actionFor(visit)}
                onOpen={setSelected}
              />
            ))}
          </GroupSection>

          <GroupSection title="Expected" count={data?.expected.length ?? 0}>
            {data?.expected.map((visit) => (
              <VisitorRow
                key={visit.id}
                visit={visit}
                action={actionFor(visit)}
                onOpen={setSelected}
              />
            ))}
          </GroupSection>

          <GroupSection title="Completed" count={data?.completed.length ?? 0}>
            {data?.completed.map((visit) => (
              <VisitorRow key={visit.id} visit={visit} onOpen={setSelected} />
            ))}
          </GroupSection>
        </>
      )}

      <p className="gate__log-link t-caption">
        Looking for another date?{' '}
        <Button variant="link" onClick={() => navigate('/log')}>
          Open the visit log
        </Button>
      </p>

      {selected && user ? (
        <VisitDetailDrawer
          visit={selected}
          user={user}
          onClose={() => setSelected(null)}
          actions={actionFor(selected)}
        />
      ) : null}

      {checkingOut ? (
        <CheckOutConfirmation
          visit={checkingOut}
          busy={busy}
          error={actionError}
          onCancel={() => {
            setCheckingOut(null)
            setActionError(null)
          }}
          onConfirm={confirmCheckOut}
        />
      ) : null}
    </div>
  )
}

/**
 * 07 — Check-out confirmation.
 *
 * The candidate is named in the title and shown with their photograph, because
 * FR-4.2 exists precisely so a mis-tap on a neighbouring row is visible before
 * it commits. Focus starts on Cancel and Enter does not confirm — both handled
 * by `ConfirmDialog`.
 */
function CheckOutConfirmation({
  visit,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  visit: Visit
  busy: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const name = visit.candidate_name ?? 'this visitor'
  const since = visit.actual_check_in_time
  const onPremises = timeOnPremises(since, new Date().toISOString())

  return (
    <ConfirmDialog
      title={`Check out ${name}?`}
      consequence={
        visit.state === 'OVERSTAY'
          ? // The one place the system says how to clear an alert — and it is
            // true, because nothing else does (BR-7, FR-4.5).
            "This can't be undone. If they come back, they'll need a new registration. Checking out clears the overstay alert on the dashboard."
          : "This can't be undone. If they come back, they'll need a new registration."
      }
      confirmLabel="Check out"
      cancelLabel="Cancel"
      busy={busy}
      error={error}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <div className="checkout-subject">
        <Avatar
          visitId={visit.id}
          name={visit.candidate_name}
          hasPhoto={visit.has_photo}
          isPurged={visit.is_purged}
        />
        <div>
          <p className="t-body-strong">{name}</p>
          <p className="t-secondary">
            {[visit.position_applied_for, visit.interview_location]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="t-secondary">Interviewer {visit.interviewer_name}</p>
          {since ? (
            <p className="t-numeric">
              In since {formatTime(since)}
              {onPremises ? ` · ${onPremises} on premises` : ''}
            </p>
          ) : null}
        </div>
      </div>
    </ConfirmDialog>
  )
}
