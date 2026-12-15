/**
 * Countdown / overdue meter (components.md D.2).
 *
 * The bar's baseline is the **effective** end time, not the scheduled one. That
 * is deliberate and it is the clearest feedback the product gives: when fifteen
 * minutes are granted, the meter visibly resets, which is how a user sees that
 * the extension actually landed (extensions §4, AC-6).
 *
 * Three reading modes, per the design:
 *   more than 10 minutes left → `25m left`, secondary text
 *   10 minutes or fewer       → `6m left`, overdue colour, bar near full
 *   past the effective end    → `+12m overdue`, state colour, bar full
 */

import { useTick } from '../lib/poll'
import { formatDuration, minutesUntil } from '../lib/time'

export function CountdownMeter({
  effectiveEnd,
  scheduledStart,
  state,
}: {
  effectiveEnd: string
  scheduledStart: string
  state: string
}) {
  // A local tick re-renders the number. The *state* only ever changes from
  // server data — this never decides that a visit has become overdue.
  useTick(30_000)

  const remaining = minutesUntil(effectiveEnd)
  if (remaining === null) return null

  const overdue = remaining < 0
  const minutes = Math.abs(remaining)

  const startMs = new Date(scheduledStart).getTime()
  const endMs = new Date(effectiveEnd).getTime()
  const span = Math.max(1, endMs - startMs)
  const elapsed = Math.min(1, Math.max(0, (Date.now() - startMs) / span))

  const tone = overdue
    ? state === 'OVERSTAY'
      ? 'overstay'
      : 'overdue'
    : remaining <= 10
      ? 'closing'
      : 'calm'

  const text = overdue
    ? `+${formatDuration(minutes)} overdue`
    : `${formatDuration(minutes)} left`

  return (
    <div className={`countdown countdown--${tone}`}>
      <span className="t-countdown countdown__value">{text}</span>
      <span className="countdown__bar" aria-hidden="true">
        <span
          className="countdown__fill"
          style={{ width: `${Math.round(elapsed * 100)}%` }}
        />
      </span>
    </div>
  )
}

/** A static duration, for completed visits where nothing is counting. */
export function ElapsedOnPremises({ label }: { label: string | null }) {
  // Empty, never zero, where a timestamp is missing (visit-log §4.3).
  if (!label) return <span className="t-numeric countdown__static">—</span>
  return <span className="t-numeric countdown__static">{label} on premises</span>
}
