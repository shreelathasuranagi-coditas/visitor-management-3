/**
 * The visit-state contract, in one place.
 *
 * Each state carries a colour token, an icon and a plain word — the triple that
 * makes NFR-4.4 hold. "Colour + icon + word" is not a styling preference; it is
 * what lets the dashboard be read with colour perception removed entirely, so
 * the mapping lives here and every component imports it rather than inventing
 * its own.
 *
 * The words are the user's words, never the enum (design-system §9): a guard
 * reads "Inside", not `CHECKED_IN`.
 */

import type { IconName } from '../components/Icon'
import type { VisitState } from './types'

export interface StateMeta {
  /** The exact wording the UI uses. */
  label: string
  icon: IconName
  /** Token prefix: `--state-{slug}-fg | -bg | -border | -accent`. */
  slug: string
  group: 'expected' | 'inside' | 'completed'
}

export const STATE_META: Record<VisitState, StateMeta> = {
  EXPECTED: {
    label: 'Expected',
    icon: 'clock',
    slug: 'expected',
    group: 'expected',
  },
  CHECKED_IN: {
    label: 'Inside',
    icon: 'user-check',
    slug: 'checked-in',
    group: 'inside',
  },
  EXTENDED: {
    label: 'Extended',
    icon: 'clock-plus',
    slug: 'extended',
    group: 'inside',
  },
  OVERDUE: {
    label: 'Overdue',
    icon: 'clock-alert',
    slug: 'overdue',
    group: 'inside',
  },
  OVERSTAY: {
    label: 'Overstay',
    icon: 'alert-octagon',
    slug: 'overstay',
    group: 'inside',
  },
  CHECKED_OUT: {
    label: 'Checked out',
    icon: 'logout',
    slug: 'checked-out',
    group: 'completed',
  },
  NO_SHOW: {
    label: 'No show',
    icon: 'user-slash',
    slug: 'no-show',
    group: 'completed',
  },
  CANCELLED: {
    label: 'Cancelled',
    icon: 'circle-slash',
    slug: 'cancelled',
    group: 'completed',
  },
}

/** Every state, in the order the styleguide and the state filter list them. */
export const ALL_STATES: VisitState[] = [
  'EXPECTED',
  'CHECKED_IN',
  'EXTENDED',
  'OVERDUE',
  'OVERSTAY',
  'CHECKED_OUT',
  'NO_SHOW',
  'CANCELLED',
]

export function isOnPremises(state: VisitState): boolean {
  return STATE_META[state].group === 'inside'
}

export function isTerminal(state: VisitState): boolean {
  return STATE_META[state].group === 'completed'
}

/**
 * Which actions a role *may* see for a state.
 *
 * This is a usability aid and nothing more — every one of these is decided
 * again server-side on the request itself (NFR-3.2). Removing this file would
 * not widen what anyone can do; it would only show people controls that then
 * fail. The capability matrix it mirrors is requirement.md §3.
 */
export const ROLE_CAPABILITIES = {
  /** Only Security and Admin, in any state (BR-6). */
  canCheckIn: (role: string, state: VisitState) =>
    (role === 'SECURITY' || role === 'ADMIN') && state === 'EXPECTED',

  canCheckOut: (role: string, state: VisitState) =>
    (role === 'SECURITY' || role === 'ADMIN') && isOnPremises(state),

  /** Never Security (BR-5); only from OVERDUE (FR-6.1). */
  canExtend: (role: string, state: VisitState, extensionsUsed: number, max: number) =>
    (role === 'INTERVIEWER' || role === 'ADMIN') &&
    state === 'OVERDUE' &&
    extensionsUsed < max,

  /** Registration is editable only while EXPECTED, for anyone (BR-8). */
  canEditRegistration: (role: string, state: VisitState) =>
    (role === 'INTERVIEWER' || role === 'ADMIN') && state === 'EXPECTED',

  canAcknowledgeOverstay: (role: string, state: VisitState) =>
    (role === 'SECURITY' || role === 'ADMIN') && state === 'OVERSTAY',

  canViewAudit: (role: string) => role === 'ADMIN',

  canExport: (role: string) => role === 'ADMIN',

  canManageUsers: (role: string) => role === 'ADMIN',
} as const
