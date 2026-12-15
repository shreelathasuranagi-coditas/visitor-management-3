/**
 * Input, Select, Textarea and the field wrapper (components.md A.2).
 *
 * Anatomy is fixed: persistent visible label · optional hint · control ·
 * error line of reserved height, so the layout does not jump when an error
 * appears. Placeholders are examples, never labels (design-system §10.7).
 *
 * Errors are tied to the control with `aria-describedby` and carry an icon —
 * never red text alone (NFR-4.4).
 */

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'

import { Icon } from './Icon'

interface FieldShellProps {
  label: string
  hint?: string
  error?: string | null
  required?: boolean
  /** Marks an optional field instead, where almost everything is required. */
  optional?: boolean
  children: (ids: { id: string; describedBy: string | undefined }) => ReactNode
}

export function Field({
  label,
  hint,
  error,
  required,
  optional,
  children,
}: FieldShellProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') ||
    undefined

  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required ? (
          <span className="field__required" aria-hidden="true">
            *
          </span>
        ) : null}
        {optional ? <span className="field__optional">optional</span> : null}
      </label>
      {hint ? (
        <p className="field__hint t-caption" id={hintId}>
          {hint}
        </p>
      ) : null}
      {children({ id, describedBy })}
      {/* Reserved height — the row does not move when a message appears. */}
      <div className="field__message" id={errorId} aria-live="polite">
        {error ? (
          <>
            <Icon name="alert-triangle" size={14} />
            <span>{error}</span>
          </>
        ) : null}
      </div>
    </div>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  label: string
  hint?: string
  error?: string | null
}

export function Input({ label, hint, error, required, ...rest }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required}>
      {({ id, describedBy }) => (
        <input
          id={id}
          className="control input"
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          required={required}
          {...rest}
        />
      )}
    </Field>
  )
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string
  hint?: string
  error?: string | null
  children: ReactNode
}

export function Select({
  label,
  hint,
  error,
  required,
  children,
  ...rest
}: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required}>
      {({ id, describedBy }) => (
        <div className="select-wrap">
          <select
            id={id}
            className="control select"
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            required={required}
            {...rest}
          >
            {children}
          </select>
          <Icon name="chevron-down" size={18} className="select-wrap__chevron" />
        </div>
      )}
    </Field>
  )
}

/** Fieldset + legend for a form card (registration groups its fields this way). */
export function FieldSet({
  legend,
  children,
}: {
  legend: string
  children: ReactNode
}) {
  return (
    <fieldset className="fieldset card">
      <legend className="fieldset__legend t-overline">{legend}</legend>
      {children}
    </fieldset>
  )
}

/** Two fields side by side at `md`+, stacked below. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="field-row">{children}</div>
}

/**
 * The ID last-4 input.
 *
 * Four single-character boxes behind a permanent `••••` prefix. This is BR-9
 * expressed as an affordance rather than a validation message: the form makes
 * a full number *visibly impossible* to record, instead of accepting one and
 * then rejecting it. A paste of something longer keeps the last four and says
 * so (screen 03).
 */
export function IdLast4Input({
  value,
  onChange,
  error,
}: {
  value: string
  onChange: (next: string) => void
  error?: string | null
}) {
  const id = useId()
  const errorId = `${id}-error`
  const noteId = `${id}-note`
  const digits = value.padEnd(4, ' ').slice(0, 4).split('')
  // Set when a paste carried more than four digits, so the form can say what
  // it did with the rest rather than silently dropping them.
  const [truncated, setTruncated] = useState(false)

  const setDigit = (index: number, raw: string) => {
    const only = raw.replace(/\D/g, '')
    setTruncated(raw.replace(/\D/g, '').length > 1 && only.length > 4)
    if (!only) {
      const next = digits.map((d, i) => (i === index ? ' ' : d)).join('').trimEnd()
      onChange(next.replace(/\s/g, ''))
      return
    }
    // A paste into any box keeps only the last four digits of what arrived.
    const incoming = only.slice(-4)
    if (incoming.length > 1) {
      onChange(incoming)
      return
    }
    const next = [...digits]
    next[index] = incoming
    onChange(next.join('').replace(/\s/g, ''))
    const nextBox = document.getElementById(`${id}-${index + 1}`)
    nextBox?.focus()
  }

  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <span className="field__label" id={`${id}-label`}>
        Last 4 digits
        <span className="field__required" aria-hidden="true">
          *
        </span>
      </span>
      <div
        className="id-last4"
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={`${noteId}${error ? ` ${errorId}` : ''}`}
      >
        <span className="id-last4__prefix" aria-hidden="true">
          ••••
        </span>
        {[0, 1, 2, 3].map((index) => (
          <input
            key={index}
            id={`${id}-${index}`}
            className="id-last4__box"
            inputMode="numeric"
            // One character. There is no control here that could hold more.
            maxLength={1}
            autoComplete="off"
            aria-label={`Digit ${index + 1} of 4`}
            value={digits[index].trim()}
            onChange={(e) => setDigit(index, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digits[index].trim() && index > 0) {
                document.getElementById(`${id}-${index - 1}`)?.focus()
              }
            }}
          />
        ))}
      </div>
      <p className="t-caption" id={noteId}>
        Only the last 4 digits are stored. Never record a full ID number.
      </p>
      <div className="field__message" id={errorId} aria-live="polite">
        {error ? (
          <>
            <Icon name="alert-triangle" size={14} />
            <span>{error}</span>
          </>
        ) : null}
        {truncated ? <span>Kept the last 4 digits only.</span> : null}
      </div>
    </div>
  )
}
