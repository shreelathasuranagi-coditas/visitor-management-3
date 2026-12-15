/**
 * Photo thumbnail (components.md A.5).
 *
 * Four renderings, and the distinction between the last two matters: a visit
 * with no photo *yet* is not the same as a visit whose photo has been purged.
 * The first is a visitor who has not arrived; the second is the retention
 * policy having worked, and it gets a designed treatment rather than a blank
 * (FR-10.2, AC-13).
 *
 * The image is fetched from the authorised photo route. The reference is never
 * a URL and the store is never mounted statically (FR-10.5, NFR-3.7), so a
 * request that is not permitted simply returns nothing — handled here as the
 * initials fallback rather than a broken image.
 */

import { useState } from 'react'

import { gate } from '../lib/api'
import { Icon } from './Icon'

function initials(name: string | null): string {
  if (!name) return ''
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

interface AvatarProps {
  visitId: number
  name: string | null
  hasPhoto: boolean
  isPurged: boolean
  size?: 'row' | 'lg'
}

export function Avatar({
  visitId,
  name,
  hasPhoto,
  isPurged,
  size = 'row',
}: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const cls = `avatar avatar--${size}`

  if (isPurged) {
    return (
      <span
        className={`${cls} avatar--purged`}
        title="Photo purged after 90 days"
        role="img"
        aria-label="Photograph purged after 90 days"
      >
        <Icon name="eraser" size={size === 'lg' ? 28 : 18} />
      </span>
    )
  }

  if (hasPhoto && !failed) {
    return (
      <img
        className={cls}
        src={gate.photoUrl(visitId, size === 'lg' ? 'full' : 'thumb')}
        alt={name ? `Gate photograph of ${name}` : 'Gate photograph'}
        onError={() => setFailed(true)}
        loading="lazy"
      />
    )
  }

  // Expected, or a photo we are not permitted to see. Either way: initials.
  return (
    <span className={`${cls} avatar--empty`} aria-hidden="true">
      {initials(name) || <Icon name="user" size={size === 'lg' ? 28 : 18} />}
    </span>
  )
}
