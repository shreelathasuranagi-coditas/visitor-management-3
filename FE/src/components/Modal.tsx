/**
 * Modal, drawer and confirmation dialog.
 *
 * `ConfirmDialog` carries three deliberate frictions, all from NFR-4.5 and
 * FR-4.2:
 *
 *  1. The title **names the subject** — "Check out Priya Nair?" — because a
 *     mis-tap on a neighbouring row at a doorway must be visible before it
 *     commits.
 *  2. Focus starts on **Cancel**, not on the destructive action.
 *  3. **Enter does not confirm.** A destructive action requires a deliberate
 *     activation of its own control; Escape still cancels.
 */

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

import { Button, IconButton } from './Button'
import { InlineAlert } from './Feedback'

/** Traps focus inside `ref` and restores it to the opener on unmount. */
function useFocusTrap(
  ref: React.RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const node = ref.current
    if (!node) return

    const focusables = () =>
      Array.from(
        node.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      // Focus returns to the row that opened it (screen 09).
      opener?.focus?.()
    }
  }, [ref, onClose])
}

/* ----------------------------------------------------------------- modal --- */

export function Modal({
  title,
  onClose,
  children,
  footer,
  /** `alertdialog` for anything destructive, so it is announced as such. */
  alert,
  describedById,
  width = 420,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  alert?: boolean
  describedById?: string
  width?: number
}) {
  const panel = useRef<HTMLDivElement>(null)
  useFocusTrap(panel, onClose)

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        className="modal"
        style={{ maxWidth: width }}
        role={alert ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-label={title}
        aria-describedby={describedById}
      >
        <div className="modal__header">
          <h2 className="modal__title t-section-title">{title}</h2>
          <IconButton icon="x" label="Close" onClick={onClose} size="sm" />
        </div>
        <div className="modal__body">{children}</div>
        {footer ? <div className="modal__footer">{footer}</div> : null}
      </div>
    </div>
  )
}

/* -------------------------------------------------------- confirm dialog --- */

export function ConfirmDialog({
  title,
  consequence,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
  busy,
  error,
  children,
  /** Blocks confirm until something else is satisfied (e.g. a typed name). */
  confirmDisabled,
}: {
  title: string
  consequence: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  onCancel: () => void
  busy?: boolean
  error?: string | null
  children?: ReactNode
  confirmDisabled?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const describedById = 'confirm-consequence'

  const handleClose = useCallback(() => {
    if (!busy) onCancel()
  }, [busy, onCancel])

  useFocusTrap(panel, handleClose)

  // Focus starts on Cancel — the safe option is the one under the cursor.
  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  // Enter must not confirm. The destructive control has to be activated itself.
  const swallowEnter = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter') {
      const target = event.target as HTMLElement
      const isTheConfirmButton = target.dataset.confirm === 'true'
      if (!isTheConfirmButton) event.preventDefault()
    }
  }

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && handleClose()}>
      <div
        ref={panel}
        className={`modal modal--confirm${tone === 'danger' ? ' modal--danger' : ''}`}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        aria-describedby={describedById}
        onKeyDown={swallowEnter}
      >
        <div className="modal__header">
          <h2 className="modal__title t-section-title">{title}</h2>
        </div>
        <div className="modal__body">
          {children}
          <p id={describedById} className="modal__consequence">
            {consequence}
          </p>
          {error ? (
            <InlineAlert tone="danger" assertive>
              {error}
            </InlineAlert>
          ) : null}
        </div>
        <div className="modal__footer modal__footer--split">
          <Button ref={cancelRef} onClick={handleClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={busy}
            disabled={confirmDisabled}
            data-confirm="true"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- drawer --- */

/**
 * Right-side drawer at `lg`+, bottom sheet below `md` (components.md F.3).
 * Focus-trapped, Escape closes, focus returns to the originating row.
 */
export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  useFocusTrap(panel, onClose)

  return (
    <div className="scrim scrim--drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="drawer__header">
          <h2 className="drawer__title t-section-title">{title}</h2>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        <div className="drawer__body">{children}</div>
      </div>
    </div>
  )
}
