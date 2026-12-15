/**
 * Extension control (components.md D.3).
 *
 * The thing to notice is what this component does *not* contain: there is no
 * number input, no stepper and no "custom" option anywhere in it. FR-6.2 fixes
 * the increment at fifteen minutes, so the interface offers no way to express
 * any other figure — and the API call that backs it sends no body at all.
 *
 * Three renderings, and the third is the point:
 *   extensions remain, visit OVERDUE → button enabled, pips show usage
 *   both used                        → disabled, with the reason beside it
 *   visit OVERSTAY                   → the button is **removed**, not disabled,
 *                                      because the action is permanently gone
 *                                      (FR-7.2, screen 04)
 *
 * The enabled state is a hint. The cap is enforced server-side under a row
 * lock, so a stale interface cannot push the count past two (NFR-3.5).
 */

import { useConfig } from '../lib/config'
import type { VisitState } from '../lib/types'
import { Button } from './Button'

export function ExtensionPips({
  used,
  max,
}: {
  used: number
  max: number
}) {
  return (
    <span className="pips">
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`pips__pip${i < used ? ' pips__pip--used' : ''}`}
          aria-hidden="true"
        />
      ))}
      {/* Shape alone is never the signal (NFR-4.4). */}
      <span className="pips__text t-caption">
        {used} of {max} used
      </span>
    </span>
  )
}

export function ExtensionControl({
  state,
  extensionsUsed,
  onExtend,
  busy,
  /** False for Security in every state — the control simply is not there. */
  permitted,
}: {
  state: VisitState
  extensionsUsed: number
  onExtend: () => void
  busy?: boolean
  permitted: boolean
}) {
  const { extension_minutes: minutes, max_extensions: max } = useConfig()

  if (!permitted) return null

  // Permanently gone, not temporarily unavailable. No disabled button here.
  if (state === 'OVERSTAY') {
    return (
      <p className="extension extension--gone t-secondary">
        No extensions remain. Security has been alerted.
      </p>
    )
  }

  if (state !== 'OVERDUE') return null

  const exhausted = extensionsUsed >= max

  return (
    <div className="extension">
      {exhausted ? (
        <>
          <Button disabled icon="plus">
            Extend {minutes} min
          </Button>
          <p className="t-caption extension__reason">
            No extensions remain ({extensionsUsed} of {max} used). Security has
            been alerted.
          </p>
        </>
      ) : (
        <>
          <Button variant="primary" icon="plus" onClick={onExtend} loading={busy}>
            Extend {minutes} min
          </Button>
          <ExtensionPips used={extensionsUsed} max={max} />
        </>
      )}
    </div>
  )
}
