/**
 * Button (components.md A.1).
 *
 * Two rules from the design worth keeping in view while reading this:
 *
 *  - `danger` never appears without a confirmation behind it (NFR-4.5).
 *  - A disabled button must be accompanied by text explaining why. A dead
 *    control on its own is how FR-6.4 gets broken, so callers pass `reason`
 *    and it renders beside the button.
 */

import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

import { Icon, type IconName } from './Icon'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: Variant
  size?: Size
  icon?: IconName
  /** Spans the container — the gate profile's primary action does this. */
  block?: boolean
  loading?: boolean
  children?: ReactNode
  /** React 19 passes `ref` as an ordinary prop; the confirm dialog needs it. */
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  block,
  loading,
  disabled,
  children,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = [
    'btn',
    `btn--${variant}`,
    `btn--${size}`,
    block ? 'btn--block' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      type={type}
      className={classes}
      // Inert while loading, so a double tap cannot submit twice.
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="btn__spinner" aria-hidden="true" />
      ) : icon ? (
        <Icon name={icon} size={size === 'lg' ? 22 : 18} />
      ) : null}
      {children ? <span className="btn__label">{children}</span> : null}
    </button>
  )
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName
  /** Required: an icon-only button needs an accessible name and a tooltip. */
  label: string
  variant?: Variant
  size?: Size
}

export function IconButton({
  icon,
  label,
  variant = 'ghost',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={['btn', 'btn--icon', `btn--${variant}`, `btn--${size}`, className ?? '']
        .filter(Boolean)
        .join(' ')}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size === 'lg' ? 24 : 20} />
    </button>
  )
}

/**
 * A disabled action with its reason beside it.
 *
 * This pairing is the design's answer to FR-6.4 and to the "Opens 15:00" state
 * on an expected row: the control explains itself rather than sitting dead.
 */
export function DisabledAction({
  label,
  reason,
  size = 'md',
}: {
  label: string
  reason: string
  size?: Size
}) {
  return (
    <div className="disabled-action">
      <button type="button" className={`btn btn--secondary btn--${size}`} disabled>
        <span className="btn__label">{label}</span>
      </button>
      <p className="t-caption disabled-action__reason">{reason}</p>
    </div>
  )
}
