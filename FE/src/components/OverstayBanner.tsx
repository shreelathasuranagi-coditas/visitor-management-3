/**
 * Overstay alert banner (components.md D.6, screen 05).
 *
 * Read the JSX below and notice what is missing: there is no close button, no
 * dismiss, no snooze, no "hide for an hour". BR-7 says only check-out clears an
 * overstay, and the design brief is explicit that the interface must not even
 * *suggest* such a control exists. So none is rendered — not disabled, not
 * hidden behind a menu. Absent.
 *
 * `Acknowledge` records who is acting on it (FR-7.4). It does not clear the
 * alert, does not change state and does not unpin the row — and after it is
 * used, the banner stays and gains the acknowledgement line.
 */

import { formatTime } from '../lib/time'
import { Button } from './Button'
import { Icon } from './Icon'

export function OverstayBanner({
  count,
  onAcknowledge,
  acknowledgedBy,
  acknowledgedAt,
  busy,
}: {
  count: number
  /** Omitted for an interviewer — they have no acknowledge capability. */
  onAcknowledge?: () => void
  acknowledgedBy?: string | null
  acknowledgedAt?: string | null
  busy?: boolean
}) {
  if (count < 1) return null

  const acknowledged = Boolean(acknowledgedBy)

  return (
    <div
      className="overstay-banner"
      // A new overstay interrupts; it is the one thing in the product that
      // warrants assertive (design-system §10.6).
      role="alert"
      aria-live="assertive"
    >
      <Icon name="alert-octagon" size={24} className="overstay-banner__icon" />
      <div className="overstay-banner__body">
        <p className="overstay-banner__headline t-body-strong">
          {count === 1
            ? '1 visitor has overstayed.'
            : `${count} visitors have overstayed.`}
        </p>
        <p className="overstay-banner__text">
          Check them out to clear this alert. Acknowledging does not.
        </p>
        {acknowledged ? (
          <p className="overstay-banner__ack t-caption">
            Acknowledged by {acknowledgedBy}
            {acknowledgedAt ? ` at ${formatTime(acknowledgedAt)}` : ''}
          </p>
        ) : null}
      </div>
      {onAcknowledge && !acknowledged ? (
        <Button onClick={onAcknowledge} loading={busy}>
          Acknowledge
        </Button>
      ) : acknowledged ? (
        <span className="overstay-banner__marker t-caption">
          <Icon name="check" size={16} /> Acknowledged
        </span>
      ) : null}
    </div>
  )
}
