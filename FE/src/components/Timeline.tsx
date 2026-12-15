/**
 * Audit timeline (components.md C.5, screen 09, FR-9.3).
 *
 * A ledger, oldest first. Each node: event name in plain words · actor and
 * their role · server timestamp · before → after state.
 *
 * **This component has no edit control, no delete control and no overflow
 * menu — at all.** FR-9.4 and BR-11 make audit records immutable for every
 * role including Admin, and the design expresses that rather than relying on
 * the server to refuse: there is nothing here to click that could change
 * anything, and a permanent lock-icon footnote says so in words.
 *
 * System-initiated nodes carry a cog and the actor "System", because no human
 * acted — a distinction that matters when the trail is read as evidence.
 */

import { formatDateTime, formatDateTimeLong } from '../lib/time'
import { STATE_META } from '../lib/states'
import { ROLE_LABEL } from '../lib/roles'
import type { AuditEvent, AuditEventType } from '../lib/types'
import { Icon, type IconName } from './Icon'
import { Skeleton } from './Feedback'
import { StateBadge } from './StateBadge'

/** The eleven event types of FR-9.3, in the user's words. There is no twelfth. */
const EVENT_LABEL: Record<AuditEventType, string> = {
  REGISTRATION_CREATED: 'Registered',
  REGISTRATION_EDITED: 'Registration edited',
  REGISTRATION_CANCELLED: 'Registration cancelled',
  CHECKED_IN: 'Checked in',
  EXTENSION_GRANTED: 'Extension granted',
  MARKED_OVERDUE: 'Marked overdue',
  MARKED_OVERSTAY: 'Marked overstay',
  OVERSTAY_ACKNOWLEDGED: 'Overstay acknowledged',
  CHECKED_OUT: 'Checked out',
  MARKED_NO_SHOW: 'Marked no-show',
  RECORD_PURGED: 'Record purged',
}

const EVENT_ICON: Record<AuditEventType, IconName> = {
  REGISTRATION_CREATED: 'clipboard',
  REGISTRATION_EDITED: 'clipboard',
  REGISTRATION_CANCELLED: 'circle-slash',
  CHECKED_IN: 'user-check',
  EXTENSION_GRANTED: 'plus-circle',
  MARKED_OVERDUE: 'clock-alert',
  MARKED_OVERSTAY: 'alert-octagon',
  OVERSTAY_ACKNOWLEDGED: 'check',
  CHECKED_OUT: 'logout',
  MARKED_NO_SHOW: 'user-slash',
  RECORD_PURGED: 'eraser',
}

export function Timeline({
  events,
  loading,
}: {
  events: AuditEvent[]
  loading?: boolean
}) {
  if (loading) {
    return (
      <div className="timeline">
        {[0, 1, 2].map((i) => (
          <div className="timeline__node" key={i}>
            <Skeleton width={28} height={28} radius="var(--p-radius-full)" />
            <div className="timeline__lines">
              <Skeleton width="45%" height={16} />
              <Skeleton width="65%" height={13} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="timeline">
      <ol className="timeline__list">
        {events.map((event) => {
          const system = event.actor_name === null
          const actor = system
            ? 'System'
            : `${event.actor_name} · ${event.actor_role ? ROLE_LABEL[event.actor_role] : ''}`

          // The accessible name reads as one sentence, so a screen reader hears
          // the event rather than four disconnected fragments.
          const accessibleName = [
            EVENT_LABEL[event.event_type],
            system ? 'by the system' : `by ${event.actor_name}, ${event.actor_role ? ROLE_LABEL[event.actor_role] : ''}`,
            formatDateTimeLong(event.event_at),
            event.from_state && event.to_state
              ? `${STATE_META[event.from_state].label} to ${STATE_META[event.to_state].label}`
              : '',
          ]
            .filter(Boolean)
            .join(', ')

          return (
            <li className="timeline__node" key={event.id} aria-label={accessibleName}>
              <span
                className={`timeline__dot${system ? ' timeline__dot--system' : ''}`}
                aria-hidden="true"
              >
                <Icon name={system ? 'cog' : EVENT_ICON[event.event_type]} size={16} />
              </span>
              <div className="timeline__lines" aria-hidden="true">
                <p className="timeline__event t-body-strong">
                  {EVENT_LABEL[event.event_type]}
                  {event.detail ? (
                    <span className="timeline__detail t-secondary"> — {event.detail}</span>
                  ) : null}
                </p>
                <p className="timeline__meta t-secondary">
                  <span>{actor}</span>
                  <span className="t-numeric">{formatDateTime(event.event_at)}</span>
                </p>
                <p className="timeline__states">
                  {event.from_state ? (
                    <StateBadge state={event.from_state} size="sm" />
                  ) : (
                    <span className="t-caption">—</span>
                  )}
                  <Icon name="arrow-right" size={14} />
                  {event.to_state ? (
                    <StateBadge state={event.to_state} size="sm" />
                  ) : (
                    <span className="t-caption">no state change</span>
                  )}
                </p>
              </div>
            </li>
          )
        })}
      </ol>

      {/* Permanent, and the only "control" this component has. */}
      <p className="timeline__footnote t-caption">
        <Icon name="lock" size={14} />
        Audit records cannot be edited or deleted by any role, including Admin.
      </p>
    </div>
  )
}
