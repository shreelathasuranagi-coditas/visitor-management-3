/**
 * State badge (components.md D.1).
 *
 * Always icon + word. The colour is the third signal, never the only one — a
 * dashboard read with colour perception removed must still be unambiguous
 * (NFR-4.4). `NO_SHOW` additionally renders dashed, because the one state that
 * means "nothing happened" should look unfilled.
 */

import { STATE_META } from '../lib/states'
import type { VisitState } from '../lib/types'
import { Icon } from './Icon'

export function StateBadge({
  state,
  size = 'md',
}: {
  state: VisitState
  size?: 'sm' | 'md'
}) {
  const meta = STATE_META[state]
  return (
    <span className={`state-badge state-badge--${meta.slug} state-badge--${size}`}>
      <Icon name={meta.icon} size={size === 'sm' ? 14 : 16} />
      <span>{meta.label}</span>
    </span>
  )
}

/** The 4px left stripe on a visitor row — the same signal, carried by shape. */
export function StateStripe({ state }: { state: VisitState }) {
  return (
    <span
      className={`state-stripe state-stripe--${STATE_META[state].slug}`}
      aria-hidden="true"
    />
  )
}
