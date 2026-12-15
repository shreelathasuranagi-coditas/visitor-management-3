/**
 * Consent notice block (components.md D.5, FR-10.3).
 *
 * The copy is **configuration**, not design (D-13). It arrives from
 * `GET /api/config` and renders verbatim, with its own scroll if the approved
 * wording runs longer than the reserved block. That is what lets legal or HR
 * revise the notice without a code change — and the requirement records that
 * the current wording is adopted, not yet legally approved.
 *
 * The confirmation is a checkbox rather than a switch, because it affirms an
 * event that happened ("I showed this to the candidate"), not a setting.
 */

import { useId } from 'react'

import { Icon } from './Icon'

export function ConsentBlock({
  notice,
  checked,
  onChange,
}: {
  notice: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  const id = useId()

  return (
    <div className="consent">
      <p className="consent__heading t-body-strong">
        <Icon name="shield-check" size={20} />
        Privacy notice
      </p>

      <div className="consent__notice" tabIndex={0} role="region" aria-label="Privacy notice text">
        {notice ? (
          notice.split('\n').map((line, i) => <p key={i}>{line}</p>)
        ) : (
          <p className="t-secondary">
            The privacy notice has not been configured. Check in cannot proceed
            until it is.
          </p>
        )}
      </div>

      <label className="consent__confirm" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>I have shown this notice to the candidate.</span>
      </label>
    </div>
  )
}
