/**
 * Role naming, in one place.
 *
 * The user's words, not the enum (design-system §9) — and shared, so the
 * header, the audit timeline and the user table can never disagree about what
 * a role is called.
 */

import type { IconName } from '../components/Icon'
import type { Role } from './types'

export const ROLE_LABEL: Record<Role, string> = {
  INTERVIEWER: 'Interviewer',
  SECURITY: 'Security',
  ADMIN: 'Admin',
}

/** Reserved mappings from design-system §6 — not to be swapped. */
export const ROLE_ICON: Record<Role, IconName> = {
  INTERVIEWER: 'briefcase',
  SECURITY: 'shield',
  ADMIN: 'sliders',
}
