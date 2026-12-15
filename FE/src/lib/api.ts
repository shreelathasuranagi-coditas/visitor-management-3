/**
 * The one way this app talks to the server.
 *
 * Session lives in an HttpOnly cookie, so every request carries credentials and
 * no token is ever handled in JavaScript. A 401 means the session is gone: the
 * user goes back to sign-in and anything in progress is discarded — including a
 * half-finished check-in capture (auth spec §4).
 *
 * Nothing here enforces a rule. Role and ownership are decided server-side on
 * every request (NFR-3.2, NFR-3.3); this is transport.
 */

import type {
  AppConfig,
  AuditEvent,
  CheckInContext,
  CurrentUser,
  Dashboard,
  DuplicateMatch,
  NotificationFeed,
  Paged,
  RetentionSummary,
  Role,
  User,
  Visit,
  VisitLogFilters,
  VisitWrite,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

/** Set by the auth provider so a 401 anywhere can land the user on sign-in. */
let onUnauthorised: (() => void) | null = null

export function setUnauthorisedHandler(handler: (() => void) | null): void {
  onUnauthorised = handler
}

/** Routes that may legitimately answer 401 — asking "am I signed in?" is not a failure. */
const SILENT_401 = new Set(['/api/auth/me', '/api/auth/sign-in'])

async function readError(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json()
    if (body && typeof body === 'object' && 'detail' in body) {
      const { detail } = body as { detail: unknown }
      if (typeof detail === 'string') return detail
    }
  } catch {
    /* Not JSON. Fall through to the generic message below. */
  }
  return 'Something went wrong. Try again.'
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      ...init,
      // The session cookie is the whole auth story.
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(init.body instanceof FormData
          ? {}
          : init.body
            ? { 'Content-Type': 'application/json' }
            : {}),
        ...init.headers,
      },
    })
  } catch {
    // The gate's fallback is paper, and E.5 says so in one place (NFR-4.2).
    throw new ApiError(0, "Can't reach the system. Use the paper register at the gate.")
  }

  if (res.status === 401 && !SILENT_401.has(path)) {
    onUnauthorised?.()
  }

  if (!res.ok) {
    throw new ApiError(res.status, await readError(res))
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

function query(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item))
    } else {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

/* ------------------------------------------------------------------ auth --- */

export const auth = {
  signIn: (email: string, password: string) =>
    request<CurrentUser>('/api/auth/sign-in', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signOut: () => request<void>('/api/auth/sign-out', { method: 'POST' }),

  me: () => request<CurrentUser>('/api/auth/me'),
}

export const config = {
  get: () => request<AppConfig>('/api/config'),
}

/* ----------------------------------------------------------------- visits --- */

export const visits = {
  create: (body: VisitWrite) =>
    request<Visit>('/api/visits', { method: 'POST', body: JSON.stringify(body) }),

  get: (id: number) => request<Visit>(`/api/visits/${id}`),

  update: (id: number, body: Partial<VisitWrite>) =>
    request<Visit>(`/api/visits/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  cancel: (id: number) =>
    request<Visit>(`/api/visits/${id}/cancel`, { method: 'POST' }),

  /** Advisory only. A match never blocks a registration (FR-1.5). */
  duplicateCheck: (mobile: string, email: string, date: string) =>
    request<{ matches: DuplicateMatch[] }>(
      `/api/visits/duplicate-check${query({ mobile, email, date })}`,
    ),

  log: (filters: VisitLogFilters) =>
    request<Paged<Visit>>(`/api/visits${query({ ...filters })}`),

  audit: (id: number) => request<AuditEvent[]>(`/api/visits/${id}/audit`),

  /** Admin-only early purge; the typed name must match exactly (FR-10.7). */
  purge: (id: number, confirmName: string) =>
    request<Visit>(`/api/visits/${id}/purge`, {
      method: 'POST',
      body: JSON.stringify({ confirm_name: confirmName }),
    }),
}

/* ------------------------------------------------------------------- gate --- */

export const gate = {
  dashboard: (params: { date?: string; q?: string } = {}) =>
    request<Dashboard>(`/api/gate/dashboard${query(params)}`),

  checkInContext: (id: number) =>
    request<CheckInContext>(`/api/visits/${id}/check-in-context`),

  /**
   * Multipart, and the photo is a Blob straight off the canvas — the only way a
   * photograph can reach this call (FR-3.3, BR-2). There is no path that takes
   * a file the user chose.
   */
  checkIn: (id: number, photo: Blob, consentShown: boolean) => {
    const form = new FormData()
    form.append('photo', photo, 'capture.jpg')
    form.append('consent_shown', String(consentShown))
    return request<Visit>(`/api/visits/${id}/check-in`, {
      method: 'POST',
      body: form,
    })
  },

  checkOut: (id: number) =>
    request<Visit>(`/api/visits/${id}/check-out`, {
      method: 'POST',
      body: JSON.stringify({ confirm: true }),
    }),

  /** Records who is acting. It does not clear the alert (FR-7.4, BR-7). */
  acknowledgeOverstay: (id: number) =>
    request<Visit>(`/api/visits/${id}/acknowledge-overstay`, { method: 'POST' }),

  /**
   * Photographs are fetched through an authorised route, never mounted
   * statically and never addressed by a guessable URL (FR-10.5, NFR-3.7).
   */
  photoUrl: (id: number, size: 'thumb' | 'full') =>
    `/api/visits/${id}/photo?size=${size}`,
}

/* ------------------------------------------------------- extensions & bell --- */

export const extensions = {
  /**
   * No body. The fifteen minutes are fixed server-side and are not a parameter
   * of this call — there is nothing a client could send to change them
   * (FR-6.2, BR-4).
   */
  extend: (id: number) =>
    request<Visit>(`/api/visits/${id}/extend`, { method: 'POST' }),
}

export const notifications = {
  list: () => request<NotificationFeed>('/api/notifications'),

  markRead: (id: number) =>
    request<void>(`/api/notifications/${id}/read`, { method: 'POST' }),

  markAllRead: () =>
    request<void>('/api/notifications/read-all', { method: 'POST' }),
}

/* ------------------------------------------------------------------ admin --- */

export const users = {
  list: (params: { role?: Role; active?: boolean; q?: string } = {}) =>
    request<User[]>(`/api/users${query(params)}`),

  create: (body: {
    full_name: string
    email: string
    role: Role
    password: string
  }) => request<User>('/api/users', { method: 'POST', body: JSON.stringify(body) }),

  update: (
    id: number,
    body: { full_name?: string; email?: string; role?: Role },
  ) =>
    request<User>(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  setPassword: (id: number, password: string) =>
    request<void>(`/api/users/${id}/password`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  /** Accounts are deactivated, never deleted — records reference them. */
  deactivate: (id: number) =>
    request<User>(`/api/users/${id}/deactivate`, { method: 'POST' }),

  activate: (id: number) =>
    request<User>(`/api/users/${id}/activate`, { method: 'POST' }),
}

export const retention = {
  summary: () => request<RetentionSummary>('/api/admin/retention'),
}

export const exports = {
  /**
   * The export scope is exactly the active filter set (export §4.1), so the URL
   * is built from the same filters the log is showing.
   */
  visitsCsvUrl: (filters: VisitLogFilters) =>
    `/api/export/visits.csv${query({ ...filters, page: undefined, page_size: undefined })}`,
}
