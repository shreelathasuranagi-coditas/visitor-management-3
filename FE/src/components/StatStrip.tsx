/**
 * Stat strip (components.md C.6).
 *
 * Three plain counts and nothing else. No sparklines, no deltas, no trend
 * arrows — D-9 keeps analytics out of v1 entirely, so there is nothing here to
 * chart. The Overstays tile turns red and gains the alert icon only when the
 * count is above zero; at zero it is an ordinary neutral tile, because a
 * permanently red dashboard teaches people to ignore red.
 */

import { Icon } from './Icon'

export function StatStrip({
  inside,
  expected,
  overstays,
}: {
  inside: number | null
  expected: number | null
  overstays: number | null
}) {
  return (
    <div className="stat-strip">
      <Stat label="Inside now" value={inside} live />
      <Stat label="Expected today" value={expected} />
      <Stat label="Overstays" value={overstays} alert={(overstays ?? 0) > 0} />
    </div>
  )
}

function Stat({
  label,
  value,
  alert,
  live,
}: {
  label: string
  value: number | null
  alert?: boolean
  live?: boolean
}) {
  return (
    <div className={`stat${alert ? ' stat--alert' : ''}`}>
      <div className="stat__value-row">
        {/* Loading shows an em-dash rather than a misleading zero. */}
        <span className="stat__value" aria-live={live ? 'polite' : undefined}>
          {value === null ? '—' : value}
        </span>
        {alert ? <Icon name="alert-octagon" size={22} /> : null}
      </div>
      <span className="stat__label t-overline">{label}</span>
    </div>
  )
}
