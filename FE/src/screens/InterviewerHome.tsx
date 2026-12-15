/**
 * 02 — Interviewer home (`/`), and `/mine` and `/registrations` on the same
 * component.
 *
 * The interviewer's working view of **their own** candidates. The scope is a
 * server-side data boundary, not a filter: an interviewer is served only their
 * own visits, and another interviewer's visit answers 404 on every route
 * (FR-1.4, NFR-3.3, AC-10). This screen does no filtering of its own.
 *
 * **There is no check-in or check-out control anywhere on this screen, in any
 * state.** BR-6 is absolute, and the interface must not imply otherwise.
 */

import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { extensions, gate } from '../lib/api'
import { useAuth } from '../lib/auth'
import { usePollInterval } from '../lib/config'
import { usePolling } from '../lib/poll'
import { ROLE_CAPABILITIES } from '../lib/states'
import { formatDate } from '../lib/time'
import type { Visit } from '../lib/types'
import { Button } from '../components/Button'
import { ExtensionControl } from '../components/ExtensionControl'
import {
  EmptyState,
  InlineAlert,
  OfflineBanner,
  RowSkeletons,
  useToast,
} from '../components/Feedback'
import { GroupSection } from '../components/GroupSection'
import { VisitorRow } from '../components/VisitorRow'
import { VisitDetailDrawer } from '../components/VisitDetailDrawer'
import { useConfig } from '../lib/config'

export function InterviewerHome({ title = 'Today' }: { title?: string }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const interval = usePollInterval()
  const { max_extensions: maxExtensions } = useConfig()

  const fetcher = useCallback(() => gate.dashboard(), [])
  const { data, loading, error, refresh } = usePolling(fetcher, interval)

  const [selected, setSelected] = useState<Visit | null>(null)
  const [extendingId, setExtendingId] = useState<number | null>(null)
  const [extendError, setExtendError] = useState<string | null>(null)

  const role = user?.role ?? 'INTERVIEWER'
  const isAdmin = role === 'ADMIN'

  const extend = async (visit: Visit) => {
    setExtendingId(visit.id)
    setExtendError(null)
    try {
      await extensions.extend(visit.id)
      await refresh()
      toast.show(`${visit.candidate_name ?? 'Visit'} extended.`)
    } catch (err) {
      // The cap is enforced server-side under a row lock; an enabled button is
      // only ever a hint. On refusal, re-read rather than assume (NFR-3.5).
      setExtendError(err instanceof Error ? err.message : 'Extension refused.')
      await refresh()
    } finally {
      setExtendingId(null)
    }
  }

  /** What an interviewer may do to a row — and it is a short list. */
  const actionFor = (visit: Visit) => {
    if (ROLE_CAPABILITIES.canEditRegistration(role, visit.state)) {
      return (
        <Button size="sm" onClick={() => navigate(`/visits/${visit.id}/edit`)}>
          Edit
        </Button>
      )
    }
    if (visit.state === 'OVERDUE' || visit.state === 'OVERSTAY') {
      return (
        <ExtensionControl
          state={visit.state}
          extensionsUsed={visit.extensions_used}
          onExtend={() => void extend(visit)}
          busy={extendingId === visit.id}
          permitted={role === 'INTERVIEWER' || role === 'ADMIN'}
        />
      )
    }
    // Inside, checked out, cancelled, no-show: nothing. Never a check-out.
    return null
  }

  const attention = (data?.inside ?? []).filter(
    (v) => v.state === 'OVERDUE' || v.state === 'OVERSTAY',
  )

  const total =
    (data?.inside.length ?? 0) +
    (data?.expected.length ?? 0) +
    (data?.completed.length ?? 0)

  return (
    <div className="page">
      {error ? <OfflineBanner message={error} /> : null}

      <div className="page-header">
        <div>
          <h2 className="t-page-title">{title}</h2>
          <p className="t-secondary t-numeric">
            {formatDate(data?.date ?? new Date().toISOString())}
          </p>
        </div>
        <div className="spacer" />
        <Button variant="primary" icon="plus" onClick={() => navigate('/register')}>
          Register candidate
        </Button>
      </div>

      {/* Absent entirely when there is nothing — not an empty box. */}
      {attention.length > 0 ? (
        <section className="attention">
          <h3 className="t-overline">Needs your attention</h3>
          {extendError ? (
            <InlineAlert tone="danger" assertive>
              {extendError}
            </InlineAlert>
          ) : null}
          {attention.map((visit) => (
            <AttentionCard
              key={visit.id}
              visit={visit}
              maxExtensions={maxExtensions}
              busy={extendingId === visit.id}
              onExtend={() => void extend(visit)}
              onView={() => setSelected(visit)}
              permitted={role === 'INTERVIEWER' || role === 'ADMIN'}
            />
          ))}
        </section>
      ) : null}

      {loading ? (
        <RowSkeletons count={3} />
      ) : total === 0 ? (
        <EmptyState
          icon="clipboard"
          headline="No candidates scheduled today."
          action={
            <Button variant="primary" onClick={() => navigate('/register')}>
              Register a candidate
            </Button>
          }
        />
      ) : (
        <>
          <GroupSection
            title="Inside now"
            count={data?.inside.length ?? 0}
            collapsible={false}
            live
          >
            {data?.inside.map((visit) => (
              <VisitorRow
                key={visit.id}
                visit={visit}
                action={actionFor(visit)}
                onOpen={setSelected}
                hideInterviewer={!isAdmin}
              />
            ))}
          </GroupSection>

          <GroupSection title="Expected today" count={data?.expected.length ?? 0}>
            {data?.expected.map((visit) => (
              <VisitorRow
                key={visit.id}
                visit={visit}
                action={actionFor(visit)}
                onOpen={setSelected}
                hideInterviewer={!isAdmin}
              />
            ))}
          </GroupSection>

          <GroupSection title="Completed today" count={data?.completed.length ?? 0}>
            {data?.completed.map((visit) => (
              <VisitorRow
                key={visit.id}
                visit={visit}
                onOpen={setSelected}
                hideInterviewer={!isAdmin}
              />
            ))}
          </GroupSection>
        </>
      )}

      {selected && user ? (
        <VisitDetailDrawer
          visit={selected}
          user={user}
          onClose={() => setSelected(null)}
          actions={actionFor(selected)}
        />
      ) : null}
    </div>
  )
}

/**
 * The attention card mirrors the bell panel's content inline, so an
 * interviewer working on this screen cannot miss it (FR-5.3).
 */
function AttentionCard({
  visit,
  maxExtensions,
  busy,
  onExtend,
  onView,
  permitted,
}: {
  visit: Visit
  maxExtensions: number
  busy: boolean
  onExtend: () => void
  onView: () => void
  permitted: boolean
}) {
  const overstay = visit.state === 'OVERSTAY'

  return (
    <InlineAlert
      tone={overstay ? 'danger' : 'warning'}
      title={
        overstay
          ? `No extensions remain for ${visit.candidate_name ?? 'this candidate'}.`
          : `${visit.candidate_name ?? 'This candidate'} is past the end of their interview.`
      }
      actions={
        <>
          {!overstay ? (
            <ExtensionControl
              state={visit.state}
              extensionsUsed={visit.extensions_used}
              onExtend={onExtend}
              busy={busy}
              permitted={permitted}
            />
          ) : null}
          <Button size="sm" onClick={onView}>
            View visit
          </Button>
        </>
      }
    >
      {visit.interview_location} · {visit.extensions_used} of {maxExtensions}{' '}
      extensions used
      {overstay ? ' · Security has been alerted.' : ''}
    </InlineAlert>
  )
}
