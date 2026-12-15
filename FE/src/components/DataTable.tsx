/**
 * Data table (components.md C.3) and the small display pieces that go with it.
 *
 * A real `<table>` with a `<caption>` naming the active filter set and
 * `<th scope="col">` headers. Below `md` the same data renders as cards —
 * tables never cause horizontal *page* scroll, they scroll inside their own
 * container (design-system §10.9).
 *
 * The empty-cell convention matters and is easy to get wrong: an em-dash means
 * "not applicable" (a no-show has no time on premises); italic tertiary text
 * means "purged". Never zero, never a bare blank (visit-log §4.3).
 */

import type { ReactNode } from 'react'

export function DataTable({
  caption,
  head,
  children,
  /** Rendered instead of the table body when there is nothing to show. */
  empty,
}: {
  caption: string
  head: ReactNode
  children: ReactNode
  empty?: ReactNode
}) {
  if (empty) return <>{empty}</>

  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Th({
  children,
  numeric,
}: {
  children: ReactNode
  numeric?: boolean
}) {
  return (
    <th scope="col" className={`t-overline${numeric ? ' is-numeric' : ''}`}>
      {children}
    </th>
  )
}

export function Td({
  children,
  numeric,
  className,
}: {
  children: ReactNode
  numeric?: boolean
  className?: string
}) {
  return (
    <td className={[numeric ? 'is-numeric' : '', className ?? ''].filter(Boolean).join(' ')}>
      {children}
    </td>
  )
}

/** "Not applicable" — a no-show's time on premises, say. */
export function NotApplicable() {
  return (
    <span className="t-numeric">
      <span aria-hidden="true">—</span>
      <span className="sr-only">not applicable</span>
    </span>
  )
}

/** The retention policy having worked — not data missing (FR-10.2, AC-13). */
export function PurgedCell({ children }: { children?: ReactNode }) {
  return (
    <span className="t-purged">
      {children ?? 'Candidate data purged'}
      <span className="sr-only"> — purged after 90 days</span>
    </span>
  )
}

/** Label above value — the check-in verification panel and the drawer. */
export function DetailPair({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="detail-pair">
      <span className="detail-pair__label t-caption">{label}</span>
      <span className="detail-pair__value">{children}</span>
    </div>
  )
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <div className="detail-grid">{children}</div>
}
