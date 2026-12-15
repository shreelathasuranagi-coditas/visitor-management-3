/**
 * Search field (components.md B.1) and the check-in stepper (B.4).
 *
 * Search debounces at 300ms and announces its result count politely. On the
 * dashboard it narrows the three groups **in place** and never flattens them,
 * so pinning and grouping stay meaningful under search (security-dashboard
 * §4.5) — that is the caller's job, but it is why this component returns a
 * term rather than a filtered list.
 */

import { useEffect, useId, useState } from 'react'

import { Icon } from './Icon'
import { IconButton } from './Button'

export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  /** "3 of 24 visitors match 'nair'" — announced, not just shown. */
  resultMessage,
}: {
  value: string
  onChange: (next: string) => void
  label: string
  placeholder?: string
  resultMessage?: string
}) {
  const id = useId()
  const [draft, setDraft] = useState(value)

  // Keep the box in step when the caller resets it (a cleared filter chip).
  useEffect(() => {
    setDraft(value)
  }, [value])

  useEffect(() => {
    if (draft === value) return
    const timer = window.setTimeout(() => onChange(draft), 300)
    return () => window.clearTimeout(timer)
  }, [draft, value, onChange])

  return (
    <div className="search">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <Icon name="search" size={18} className="search__icon" />
      <input
        id={id}
        className="control search__input"
        type="search"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
      />
      {draft ? (
        <IconButton
          icon="x"
          label="Clear search"
          size="sm"
          className="search__clear"
          onClick={() => {
            setDraft('')
            onChange('')
          }}
        />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {resultMessage ?? ''}
      </span>
    </div>
  )
}

/**
 * Check-in stepper. Linear, no skipping — on a phone it collapses to
 * "Step 2 of 3 · Consent".
 */
export function Stepper({
  steps,
  current,
}: {
  steps: string[]
  current: number
}) {
  return (
    <div
      className="stepper"
      aria-label={`Step ${current + 1} of ${steps.length}, ${steps[current]}`}
    >
      <p className="stepper__compact t-secondary">
        Step {current + 1} of {steps.length} · {steps[current]}
      </p>
      <ol className="stepper__dots" aria-hidden="true">
        {steps.map((step, i) => (
          <li
            key={step}
            className={`stepper__dot${i === current ? ' is-current' : ''}${
              i < current ? ' is-done' : ''
            }`}
          >
            <span className="stepper__marker">
              {i < current ? <Icon name="check" size={14} /> : i + 1}
            </span>
            <span className="stepper__label">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
