/**
 * Visitor row — the product's signature component (components.md C.1).
 *
 * Content is fixed by FR-2.2: candidate name, photo thumbnail once captured,
 * interviewer, location, scheduled start, expected end, current state, and
 * time remaining or overdue against the **effective** end time.
 *
 * The action slot offers exactly what the state permits and **nothing at all**
 * for terminal or read-only states — an empty slot, not a disabled button. A
 * disabled control invites a tap and then refuses it; an absent one says the
 * truth, which is that this visit is finished.
 */

import type { ReactNode } from 'react'

import { timeOnPremises } from '../lib/time'
import { formatRange } from '../lib/time'
import type { Visit } from '../lib/types'
import { Avatar } from './Avatar'
import { CountdownMeter, ElapsedOnPremises } from './CountdownMeter'
import { StateBadge, StateStripe } from './StateBadge'
import { isOnPremises, isTerminal } from '../lib/states'

export function VisitorRow({
  visit,
  action,
  onOpen,
  /** The interviewer's own view drops the interviewer line — it is always them. */
  hideInterviewer,
}: {
  visit: Visit
  action?: ReactNode
  onOpen?: (visit: Visit) => void
  hideInterviewer?: boolean
}) {
  const purged = visit.is_purged
  const name = purged ? 'Candidate data purged' : (visit.candidate_name ?? '')

  const meta = [
    purged ? null : visit.position_applied_for,
    visit.interview_location,
    hideInterviewer ? null : `Interviewer: ${visit.interviewer_name}`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li
      className={`visitor-row visitor-row--${visit.state.toLowerCase().replace('_', '-')}${
        purged ? ' visitor-row--purged' : ''
      }`}
    >
      <StateStripe state={visit.state} />

      {/* The whole row opens the detail drawer; the action slot stops here. */}
      <button
        type="button"
        className="visitor-row__open"
        onClick={() => onOpen?.(visit)}
        disabled={!onOpen}
      >
        <Avatar
          visitId={visit.id}
          name={visit.candidate_name}
          hasPhoto={visit.has_photo}
          isPurged={purged}
        />
        <span className="visitor-row__identity">
          <span
            className={`visitor-row__name t-body-strong${purged ? ' t-purged' : ''}`}
          >
            {name}
          </span>
          {meta ? <span className="visitor-row__meta t-secondary">{meta}</span> : null}
        </span>
        <span className="visitor-row__badge">
          <StateBadge state={visit.state} />
        </span>
        <span className="visitor-row__time">
          <span className="t-numeric visitor-row__range">
            {formatRange(visit.scheduled_start_time, visit.expected_end_time)}
          </span>
          {isOnPremises(visit.state) ? (
            <CountdownMeter
              effectiveEnd={visit.effective_end_time}
              scheduledStart={visit.scheduled_start_time}
              state={visit.state}
            />
          ) : isTerminal(visit.state) ? (
            <ElapsedOnPremises
              label={timeOnPremises(
                visit.actual_check_in_time,
                visit.actual_check_out_time,
              )}
            />
          ) : null}
        </span>
      </button>

      {/* Empty for terminal states — no control at all, rather than a dead one. */}
      <div className="visitor-row__action">{action}</div>
    </li>
  )
}
