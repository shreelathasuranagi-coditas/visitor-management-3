/**
 * 08 — Visit log (`/log`), with the export panel from screen 11 and the detail
 * drawer from screen 09.
 *
 * The historical record across dates. It carries a hard success criterion:
 * security must be able to answer "who was in the building on <date>" in under
 * a minute (§1.3) — which is why the date filter is the first control and the
 * presets sit right beside it.
 *
 * Two things this screen must get right:
 *
 *  - **The filter chip row is always visible**, because for an Admin this exact
 *    set *is* the export scope (export §4.1). What you see is what you get in
 *    the file — so nothing may hide behind a collapsed control.
 *  - **Purged rows read as anonymised, not as missing data** (FR-10.2, AC-13).
 *    They stay reachable by date, state and interviewer; they cannot be matched
 *    by search, because there is no longer a name or number to match.
 *
 * Nothing in this view writes. There is no edit, no delete, no state override
 * and no overflow menu, for any role (visit-log §6).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { exports, users as usersApi, visits as visitsApi } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ALL_STATES, STATE_META } from '../lib/states'
import {
  formatDate,
  formatTime,
  isoDaysAgo,
  timeOnPremises,
  todayIso,
} from '../lib/time'
import type { User, Visit, VisitLogFilters, VisitState } from '../lib/types'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import {
  DataTable,
  NotApplicable,
  PurgedCell,
  Td,
  Th,
} from '../components/DataTable'
import { EmptyState, Skeleton, useToast } from '../components/Feedback'
import { ExtensionPips } from '../components/ExtensionControl'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'
import { SearchField } from '../components/SearchField'
import { StateBadge } from '../components/StateBadge'
import { VisitDetailDrawer } from '../components/VisitDetailDrawer'
import { useConfig } from '../lib/config'

const PRESETS = [
  { label: 'Today', from: () => todayIso(), to: () => todayIso() },
  { label: 'Yesterday', from: () => isoDaysAgo(1), to: () => isoDaysAgo(1) },
  { label: 'Last 7 days', from: () => isoDaysAgo(6), to: () => todayIso() },
  { label: 'Last 30 days', from: () => isoDaysAgo(29), to: () => todayIso() },
]

export function VisitLog() {
  const { user } = useAuth()
  const toast = useToast()
  const { max_extensions: maxExtensions } = useConfig()
  const [params] = useSearchParams()

  const [from, setFrom] = useState(isoDaysAgo(6))
  const [to, setTo] = useState(todayIso())
  const [states, setStates] = useState<VisitState[]>([])
  const [interviewerId, setInterviewerId] = useState<number | undefined>()
  const [search, setSearch] = useState(params.get('q') ?? '')
  const [page, setPage] = useState(1)

  const [data, setData] = useState<{ items: Visit[]; total: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Visit | null>(null)
  const [exporting, setExporting] = useState(false)
  const [interviewers, setInterviewers] = useState<User[]>([])

  const isAdmin = user?.role === 'ADMIN'
  const isInterviewer = user?.role === 'INTERVIEWER'

  const filters: VisitLogFilters = useMemo(
    () => ({
      from,
      to,
      state: states.length ? states : undefined,
      // An interviewer's scope is forced server-side; this control is fixed to
      // them and cannot widen it (FR-9.1, NFR-3.3).
      interviewer_id: isInterviewer ? undefined : interviewerId,
      q: search || undefined,
      page,
      page_size: 50,
    }),
    [from, to, states, interviewerId, search, page, isInterviewer],
  )

  const load = useCallback(() => {
    setLoading(true)
    visitsApi
      .log(filters)
      .then((res) => {
        setData({ items: res.items, total: res.total })
        setError(null)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [filters])

  useEffect(load, [load])

  useEffect(() => {
    if (isInterviewer) return
    usersApi
      .list({ role: 'INTERVIEWER' })
      .then(setInterviewers)
      .catch(() => setInterviewers([]))
  }, [isInterviewer])

  const toggleState = (state: VisitState) => {
    setPage(1)
    setStates((current) =>
      current.includes(state)
        ? current.filter((s) => s !== state)
        : [...current, state],
    )
  }

  const clearAll = () => {
    setFrom(isoDaysAgo(6))
    setTo(todayIso())
    setStates([])
    setInterviewerId(undefined)
    setSearch('')
    setPage(1)
  }

  const chips = [
    { key: 'range', label: `${formatDate(from)} – ${formatDate(to)}`, clear: null },
    ...states.map((s) => ({
      key: `state-${s}`,
      label: STATE_META[s].label,
      clear: () => toggleState(s),
    })),
    interviewerId
      ? {
          key: 'interviewer',
          label:
            interviewers.find((i) => i.id === interviewerId)?.full_name ??
            'Interviewer',
          clear: () => setInterviewerId(undefined),
        }
      : null,
    search ? { key: 'q', label: `“${search}”`, clear: () => setSearch('') } : null,
  ].filter(Boolean) as { key: string; label: string; clear: (() => void) | null }[]

  const purgedInRange = (data?.items ?? []).filter((v) => v.is_purged).length

  return (
    <div className="page log">
      <div className="page-header">
        <div>
          <h2 className="t-page-title">Visit log</h2>
          <p className="t-secondary">
            {loading ? 'Loading…' : `${data?.total ?? 0} visits`}
          </p>
        </div>
        <div className="spacer" />
        {/* Admin only — and the server refuses the request regardless (§3). */}
        {isAdmin ? (
          <Button variant="primary" icon="download" onClick={() => setExporting(true)}>
            Export CSV
          </Button>
        ) : null}
      </div>

      <div className="filter-bar card">
        <div className="filter-bar__row">
          <label className="filter-bar__date">
            <span className="t-caption">From</span>
            <input
              className="control"
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setFrom(e.target.value)
                setPage(1)
              }}
            />
          </label>
          <label className="filter-bar__date">
            <span className="t-caption">To</span>
            <input
              className="control"
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                setTo(e.target.value)
                setPage(1)
              }}
            />
          </label>

          <div className="filter-bar__presets" role="group" aria-label="Date presets">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="chip"
                onClick={() => {
                  setFrom(preset.from())
                  setTo(preset.to())
                  setPage(1)
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <SearchField
            value={search}
            onChange={(next) => {
              setSearch(next)
              setPage(1)
            }}
            label="Search by candidate name or mobile number"
            placeholder="Name or mobile"
          />
        </div>

        <fieldset className="filter-bar__states">
          <legend className="t-caption">State</legend>
          {ALL_STATES.map((state) => (
            <label key={state} className="state-filter">
              <input
                type="checkbox"
                checked={states.includes(state)}
                onChange={() => toggleState(state)}
              />
              <StateBadge state={state} size="sm" />
            </label>
          ))}
        </fieldset>

        {isInterviewer ? (
          <p className="t-caption filter-bar__scope">
            <Icon name="lock" size={14} />
            {user?.full_name} (you) — you can only see candidates you
            registered.
          </p>
        ) : (
          <label className="filter-bar__interviewer">
            <span className="t-caption">Interviewer</span>
            <select
              className="control"
              value={interviewerId ?? ''}
              onChange={(e) => {
                setInterviewerId(e.target.value ? Number(e.target.value) : undefined)
                setPage(1)
              }}
            >
              <option value="">All interviewers</option>
              {interviewers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.full_name}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Always visible: for an Admin this is the export scope. */}
        <div className="filter-bar__chips">
          <span className="t-caption">Active:</span>
          {chips.map((chip) => (
            <span className="chip chip--active" key={chip.key}>
              {chip.label}
              {chip.clear ? (
                <button
                  type="button"
                  className="chip__clear"
                  onClick={chip.clear}
                  aria-label={`Remove filter ${chip.label}`}
                >
                  <Icon name="x" size={12} />
                </button>
              ) : null}
            </span>
          ))}
          <Button variant="ghost" size="sm" onClick={clearAll}>
            Clear all
          </Button>
        </div>
      </div>

      {error ? (
        <EmptyState icon="alert-triangle" headline="Couldn't load the log.">
          {error}
        </EmptyState>
      ) : loading ? (
        <div className="card">
          <Skeleton height={32} />
          <Skeleton height={32} />
          <Skeleton height={32} />
        </div>
      ) : (
        <DataTable
          caption={`Visit log, ${chips.map((c) => c.label).join(', ')}`}
          empty={
            (data?.items.length ?? 0) === 0 ? (
              <EmptyState
                icon="search"
                headline="No visits match these filters."
                action={<Button onClick={clearAll}>Clear filters</Button>}
              >
                {search && purgedInRange === 0
                  ? 'Purged records have no name or number to search on — try filtering by date, state or interviewer instead.'
                  : undefined}
              </EmptyState>
            ) : undefined
          }
          head={
            <>
              <Th>Photo</Th>
              <Th>Candidate</Th>
              <Th>Interviewer</Th>
              <Th>Scheduled</Th>
              <Th>Actual</Th>
              <Th numeric>Ext.</Th>
              <Th>State</Th>
              <Th numeric>Time</Th>
            </>
          }
        >
          {data?.items.map((visit) => (
            <tr key={visit.id}>
              <Td>
                <Avatar
                  visitId={visit.id}
                  name={visit.candidate_name}
                  hasPhoto={visit.has_photo}
                  isPurged={visit.is_purged}
                />
              </Td>
              <Td>
                <button
                  type="button"
                  className="data-table__row-button"
                  onClick={() => setSelected(visit)}
                >
                  {visit.is_purged ? <PurgedCell /> : visit.candidate_name}
                </button>
              </Td>
              <Td>{visit.interviewer_name}</Td>
              <Td numeric>
                {formatTime(visit.scheduled_start_time)}
                <br />→ {formatTime(visit.expected_end_time)}
              </Td>
              <Td numeric>
                {visit.actual_check_in_time ? (
                  <>
                    {formatTime(visit.actual_check_in_time)}
                    <br />→{' '}
                    {visit.actual_check_out_time
                      ? formatTime(visit.actual_check_out_time)
                      : '—'}
                  </>
                ) : (
                  <NotApplicable />
                )}
              </Td>
              <Td numeric>
                <ExtensionPips used={visit.extensions_used} max={maxExtensions} />
              </Td>
              <Td>
                <StateBadge state={visit.state} size="sm" />
              </Td>
              <Td numeric>
                {/* Empty, never zero, where either timestamp is missing. */}
                {timeOnPremises(
                  visit.actual_check_in_time,
                  visit.actual_check_out_time,
                ) ?? <NotApplicable />}
              </Td>
            </tr>
          ))}
        </DataTable>
      )}

      {(data?.total ?? 0) > 50 ? (
        <div className="log__pager">
          <Button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="t-numeric">
            Page {page} of {Math.ceil((data?.total ?? 0) / 50)}
          </span>
          <Button
            disabled={page >= Math.ceil((data?.total ?? 0) / 50)}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}

      {selected && user ? (
        <VisitDetailDrawer
          visit={selected}
          user={user}
          onClose={() => setSelected(null)}
        />
      ) : null}

      {exporting ? (
        <ExportPanel
          total={data?.total ?? 0}
          purgedCount={purgedInRange}
          chips={chips}
          filters={filters}
          onClose={() => setExporting(false)}
          onDownloaded={() => {
            setExporting(false)
            toast.show('Export started.')
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * 11 (Part A) — the export panel.
 *
 * The scope **is** the active filter set, so the panel states it before
 * producing anything. The exclusions are named here, at the moment of export,
 * rather than buried in documentation — and so is the purge boundary, so
 * nobody opens the file and wonders why rows are blank (AC-12, AC-13).
 */
function ExportPanel({
  total,
  purgedCount,
  chips,
  filters,
  onClose,
  onDownloaded,
}: {
  total: number
  purgedCount: number
  chips: { key: string; label: string }[]
  filters: VisitLogFilters
  onClose: () => void
  onDownloaded: () => void
}) {
  return (
    <Modal
      title="Export visit log"
      onClose={onClose}
      width={480}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            icon="download"
            onClick={() => {
              // A normal navigation: the server streams text/csv with the same
              // filters the log is showing, and writes its own ExportLog row.
              window.location.href = exports.visitsCsvUrl(filters)
              onDownloaded()
            }}
          >
            Download CSV
          </Button>
        </>
      }
    >
      <p className="t-body-strong">
        You&rsquo;re exporting {total} {total === 1 ? 'visit' : 'visits'}
      </p>

      <dl className="export-scope">
        {chips.map((chip) => (
          <div key={chip.key}>
            <dt className="t-caption">Filter</dt>
            <dd>{chip.label}</dd>
          </div>
        ))}
      </dl>

      <p className="t-secondary">
        The file contains visit and timing data. It does not include
        photographs or ID proof digits.
      </p>

      {purgedCount > 0 ? (
        <p className="t-secondary">
          {purgedCount} of these visits {purgedCount === 1 ? 'is' : 'are'} older
          than 90 days and export with candidate columns blank.
        </p>
      ) : null}
    </Modal>
  )
}
