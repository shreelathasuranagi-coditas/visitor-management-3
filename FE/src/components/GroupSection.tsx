/**
 * Group section (components.md C.2).
 *
 * Inside is rendered first and is **never collapsible**. That is not a layout
 * preference: "who is in the building right now" is the single most important
 * answer the product gives (FR-2.3), and a control that could hide it would be
 * a way to get that answer wrong. Expected and Completed may collapse, and
 * their collapsed state persists per device.
 */

import { useState, type ReactNode } from 'react'

import { Icon } from './Icon'

function storageKey(title: string): string {
  return `gatehouse.group.${title.toLowerCase().replace(/\s+/g, '-')}`
}

function readCollapsed(title: string): boolean {
  try {
    return localStorage.getItem(storageKey(title)) === 'collapsed'
  } catch {
    return false
  }
}

export function GroupSection({
  title,
  count,
  /** Inside's live sentence: "7 people in the building right now". */
  note,
  collapsible = true,
  children,
  /** Announces the count change without moving focus (design-system §10.6). */
  live,
}: {
  title: string
  count: number
  note?: string
  collapsible?: boolean
  children: ReactNode
  live?: boolean
}) {
  const [collapsed, setCollapsed] = useState(
    () => collapsible && readCollapsed(title),
  )

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try {
      localStorage.setItem(storageKey(title), next ? 'collapsed' : 'open')
    } catch {
      /* The preference just does not persist. */
    }
  }

  const header = (
    <>
      <span className="group__title t-overline">{title}</span>
      <span className="group__count" aria-live={live ? 'polite' : undefined}>
        {count}
      </span>
      {note ? <span className="group__note t-secondary">{note}</span> : null}
    </>
  )

  return (
    <section className="group">
      <div className="group__header">
        {collapsible ? (
          <button
            type="button"
            className="group__toggle"
            onClick={toggle}
            aria-expanded={!collapsed}
          >
            <Icon
              name={collapsed ? 'chevron-right' : 'chevron-down'}
              size={16}
            />
            {header}
          </button>
        ) : (
          <div className="group__toggle group__toggle--static">{header}</div>
        )}
      </div>
      {!collapsed ? <ul className="group__list">{children}</ul> : null}
    </section>
  )
}
