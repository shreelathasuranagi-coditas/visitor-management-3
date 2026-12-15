/**
 * Notification bell and panel (components.md D.7, screen 04).
 *
 * The bell is the interviewer's *only* alert channel: in-app and nothing else
 * (FR-5.5, D-4). No email, no SMS, no chat surface exists in this product, so
 * this component carries the whole weight of telling someone their candidate is
 * still in the building past time.
 *
 * Exactly two notification types exist, and the panel must not invent a third.
 * In particular a no-show produces nothing here (FR-8.2).
 *
 * The standing footer line is required by BR-7: reading an alert changes
 * nothing operational, and the panel says so where someone might assume
 * otherwise.
 */

import { useEffect, useRef } from 'react'

import { formatRange, formatTime, formatDuration } from '../lib/time'
import type { AppNotification, NotificationType } from '../lib/types'
import { Button, IconButton } from './Button'
import { EmptyState } from './Feedback'
import { ExtensionPips } from './ExtensionControl'
import { Icon } from './Icon'
import { useConfig } from '../lib/config'

export function NotificationBell({
  unreadCount,
  hasOverstay,
  onOpen,
}: {
  unreadCount: number
  hasOverstay: boolean
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      className={`bell${hasOverstay ? ' bell--overstay' : ''}`}
      onClick={onOpen}
      aria-label={
        unreadCount === 0
          ? 'Alerts, none unread'
          : `Alerts, ${unreadCount} unread`
      }
    >
      <Icon name={hasOverstay ? 'alert-octagon' : 'bell'} size={22} />
      {unreadCount > 0 ? (
        <span className="bell__badge" aria-hidden="true">
          {unreadCount}
        </span>
      ) : null}
      {/* Persisted server-side, so it survives logout and re-login (FR-5.4). */}
      <span className="sr-only" aria-live="polite">
        {unreadCount > 0 ? `${unreadCount} unread alerts` : ''}
      </span>
    </button>
  )
}

export function NotificationPanel({
  items,
  onClose,
  onExtend,
  onView,
  onMarkAllRead,
  extendingId,
  error,
  /** Security has no extension capability in any state (BR-5, FR-6.6). */
  canExtend,
}: {
  items: AppNotification[]
  onClose: () => void
  onExtend: (notification: AppNotification) => void
  onView: (visitId: number) => void
  onMarkAllRead: () => void
  extendingId?: number | null
  error?: string | null
  canExtend: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  const { max_extensions: maxExtensions, extension_minutes: minutes } = useConfig()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="scrim scrim--panel" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        className="notif-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Alerts"
        tabIndex={-1}
      >
        <div className="notif-panel__header">
          <h2 className="t-section-title">Alerts</h2>
          <div className="row" style={{ gap: 'var(--p-space-2)' }}>
            {items.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={onMarkAllRead}>
                Mark all read
              </Button>
            ) : null}
            <IconButton icon="x" label="Close alerts" size="sm" onClick={onClose} />
          </div>
        </div>

        {error ? (
          <div className="notif-panel__error" role="alert">
            <Icon name="alert-triangle" size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="notif-panel__body">
          {items.length === 0 ? (
            <EmptyState icon="check" headline="No alerts.">
              Your candidates are on schedule.
            </EmptyState>
          ) : (
            <ul className="notif-list">
              {items.map((item) => (
                <NotificationItem
                  key={item.id}
                  item={item}
                  maxExtensions={maxExtensions}
                  minutes={minutes}
                  canExtend={canExtend}
                  extending={extendingId === item.id}
                  onExtend={() => onExtend(item)}
                  onView={() => onView(item.visit_id)}
                />
              ))}
            </ul>
          )}
        </div>

        {/* BR-7, standing and unconditional. */}
        <p className="notif-panel__footer t-caption">
          Reading an alert doesn&rsquo;t clear the security alert. Only check-out
          does.
        </p>
      </div>
    </div>
  )
}

function NotificationItem({
  item,
  maxExtensions,
  minutes,
  canExtend,
  extending,
  onExtend,
  onView,
}: {
  item: AppNotification
  maxExtensions: number
  minutes: number
  canExtend: boolean
  extending: boolean
  onExtend: () => void
  onView: () => void
}) {
  const isFinal = item.type === 'FINAL_OVERSTAY'
  const extensionsRemain = item.extensions_used < maxExtensions
  const name = item.candidate_name ?? 'This candidate'

  return (
    <li className={`notif notif--${isFinal ? 'final' : 'overdue'}`}>
      <Icon
        name={isFinal ? 'alert-octagon' : 'clock-alert'}
        size={20}
        className="notif__icon"
      />
      <div className="notif__body">
        <h3 className="notif__headline t-body-strong">
          {isFinal
            ? `No extensions remain for ${name}.`
            : `${name} is ${formatDuration(item.minutes_overdue)} past the end of their interview.`}
        </h3>
        <p className="notif__meta t-secondary">
          <span className="t-numeric">
            {formatRange(item.scheduled_start_time, item.expected_end_time)}
          </span>
          {' · '}
          {item.interview_location}
        </p>
        <ExtensionPips used={item.extensions_used} max={maxExtensions} />
        {isFinal ? (
          <p className="notif__alerted t-secondary">Security has been alerted.</p>
        ) : null}
        <div className="notif__actions">
          {/* A FINAL_OVERSTAY carries no extend action, ever (FR-7.2). */}
          {!isFinal && canExtend && extensionsRemain ? (
            <Button variant="primary" size="sm" icon="plus" loading={extending} onClick={onExtend}>
              Extend {minutes} min
            </Button>
          ) : null}
          <Button size="sm" onClick={onView}>
            View visit
          </Button>
        </div>
      </div>
      <time className="notif__time t-numeric" dateTime={item.created_at}>
        {formatTime(item.created_at)}
      </time>
    </li>
  )
}

/**
 * Announces a newly arrived alert without stealing focus (screen 04).
 * A FINAL_OVERSTAY interrupts; an OVERDUE waits its turn.
 */
export function NotificationAnnouncer({
  latestType,
}: {
  latestType: NotificationType | null
}) {
  const text = !latestType
    ? ''
    : latestType === 'FINAL_OVERSTAY'
      ? 'A candidate has overstayed. No extensions remain.'
      : 'A candidate is overdue.'

  return (
    <span
      className="sr-only"
      aria-live={latestType === 'FINAL_OVERSTAY' ? 'assertive' : 'polite'}
    >
      {text}
    </span>
  )
}
