/**
 * Feedback components (components.md E): inline alert, toast, empty state,
 * skeleton, and the offline banner.
 *
 * Two notes worth keeping:
 *
 *  - Toasts carry no undo slot. Nothing in this product is reversible — a
 *    toast offering to undo a check-out would be a lie (screen 07).
 *  - Skeletons mirror the real layout rather than spinning, so the 3-second
 *    budget feels shorter and nothing shifts on arrival (NFR-2.1).
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { Icon, type IconName } from './Icon'

/* ---------------------------------------------------------- inline alert --- */

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'

const TONE_ICON: Record<AlertTone, IconName> = {
  info: 'info',
  success: 'check',
  warning: 'clock-alert',
  danger: 'alert-triangle',
}

export function InlineAlert({
  tone = 'info',
  title,
  children,
  actions,
  /** Danger and warning messages announce themselves and can take focus. */
  assertive,
}: {
  tone?: AlertTone
  title?: string
  children?: ReactNode
  actions?: ReactNode
  assertive?: boolean
}) {
  return (
    <div
      className={`alert alert--${tone}`}
      role={assertive ? 'alert' : 'status'}
      tabIndex={assertive ? -1 : undefined}
    >
      <Icon name={TONE_ICON[tone]} size={20} className="alert__icon" />
      <div className="alert__body">
        {title ? <p className="alert__title t-body-strong">{title}</p> : null}
        {children ? <div className="alert__text">{children}</div> : null}
      </div>
      {actions ? <div className="alert__actions">{actions}</div> : null}
    </div>
  )
}

/* ----------------------------------------------------------------- toast --- */

interface Toast {
  id: number
  message: string
  tone: AlertTone
}

interface ToastApi {
  /** One line, four seconds, no undo. */
  show: (message: string, tone?: AlertTone) => void
}

const ToastContext = createContext<ToastApi>({ show: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const show = useCallback((message: string, tone: AlertTone = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current, { id, message, tone }])
    window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id))
    }, 4000)
  }, [])

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.tone}`}>
            <Icon name={TONE_ICON[toast.tone]} size={18} />
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  return useContext(ToastContext)
}

/* ----------------------------------------------------------- empty state --- */

export function EmptyState({
  icon = 'info',
  headline,
  children,
  action,
}: {
  icon?: IconName
  headline: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <Icon name={icon} size={32} className="empty-state__icon" />
      <p className="empty-state__headline t-section-title">{headline}</p>
      {children ? <p className="empty-state__text t-secondary">{children}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  )
}

/* -------------------------------------------------------------- skeleton --- */

export function Skeleton({
  width,
  height = 16,
  radius,
}: {
  width?: number | string
  height?: number | string
  radius?: number | string
}) {
  return (
    <span
      className="skeleton"
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  )
}

/** Row skeletons that mirror the visitor row, so nothing shifts on arrival. */
export function RowSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div className="skeleton-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton-row" key={i}>
          <Skeleton width="var(--avatar-thumb)" height="var(--avatar-thumb)" radius="var(--p-radius-full)" />
          <div className="skeleton-row__lines">
            <Skeleton width="40%" height={18} />
            <Skeleton width="60%" height={13} />
          </div>
          <Skeleton width={92} height={18} />
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------- offline banner --- */

/**
 * The one place the documented manual fallback surfaces in the app (NFR-4.2).
 * It never blocks the view that is already loaded — stale data at the gate
 * beats a blank screen.
 */
export function OfflineBanner({ message }: { message: string }) {
  return (
    <div className="offline-banner" role="status">
      <Icon name="wifi-off" size={20} />
      <span>{message}</span>
    </div>
  )
}

/** Announces a message politely without rendering anything visible. */
export function LiveRegion({
  message,
  assertive,
}: {
  message: string
  assertive?: boolean
}) {
  return (
    <span
      className="sr-only"
      aria-live={assertive ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      {message}
    </span>
  )
}
