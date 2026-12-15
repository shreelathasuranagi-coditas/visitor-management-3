/**
 * Visit detail drawer + audit timeline (screen 09).
 *
 * Everything known about one visit in one place, and — for an Admin only — the
 * immutable sequence of everything that happened to it (FR-9.6).
 *
 * Scoping is worth being precise about: this component renders what it is
 * given. The server decides what an interviewer may see of another
 * interviewer's visit, and the answer is a 404 (AC-10, NFR-3.3). Contact
 * details reach here only when the caller is entitled to them.
 *
 * The photo is fetched through the authorised route and there is no download
 * control, because FR-10.5 makes the image access-controlled rather than a
 * file to be taken away.
 */

import { useEffect, useState } from 'react'

import { visits as visitsApi } from '../lib/api'
import { isTerminal } from '../lib/states'
import {
  formatDate,
  formatRange,
  formatTime,
  timeOnPremises,
} from '../lib/time'
import type { AuditEvent, CurrentUser, Visit } from '../lib/types'
import { Avatar } from './Avatar'
import { DetailGrid, DetailPair, NotApplicable, PurgedCell } from './DataTable'
import { ExtensionPips } from './ExtensionControl'
import { Icon } from './Icon'
import { Drawer } from './Modal'
import { StateBadge } from './StateBadge'
import { Timeline } from './Timeline'
import { useConfig } from '../lib/config'

export function VisitDetailDrawer({
  visit,
  user,
  onClose,
  /** Exactly the actions the state and role permit — see the dashboard rules. */
  actions,
}: {
  visit: Visit
  user: CurrentUser
  onClose: () => void
  actions?: React.ReactNode
}) {
  const { max_extensions: maxExtensions } = useConfig()
  const purged = visit.is_purged
  const isAdmin = user.role === 'ADMIN'

  const [audit, setAudit] = useState<AuditEvent[] | null>(null)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState<string | null>(null)

  // Admin only. For anyone else the section does not render *and* the server
  // refuses the request — the two are independent (FR-9.6).
  useEffect(() => {
    if (!isAdmin) return
    setAuditLoading(true)
    visitsApi
      .audit(visit.id)
      .then(setAudit)
      .catch((err: Error) => setAuditError(err.message))
      .finally(() => setAuditLoading(false))
  }, [isAdmin, visit.id])

  const title = purged ? 'Purged visit' : (visit.candidate_name ?? 'Visit detail')
  const onPremises = timeOnPremises(
    visit.actual_check_in_time,
    visit.actual_check_out_time,
  )

  // The guard at the gate needs the ID line to verify against physical ID.
  const showIdProof = user.role === 'SECURITY' || isAdmin
  // Contact details belong to the registering interviewer and to Admin.
  const showContact = isAdmin || user.id === visit.interviewer_id

  return (
    <Drawer title={title} onClose={onClose}>
      <div className="visit-detail__head">
        <Avatar
          visitId={visit.id}
          name={visit.candidate_name}
          hasPhoto={visit.has_photo}
          isPurged={purged}
          size="lg"
        />
        <div>
          <h3 className="t-page-title">
            {purged ? <PurgedCell /> : visit.candidate_name}
          </h3>
          {!purged && visit.position_applied_for ? (
            <p className="t-secondary">{visit.position_applied_for}</p>
          ) : null}
          <StateBadge state={visit.state} />
        </div>
      </div>

      <DetailGrid>
        {showIdProof && !purged && visit.id_proof_type ? (
          <DetailPair label="ID proof">
            {visit.id_proof_type} ••••{visit.id_proof_last4}
          </DetailPair>
        ) : null}
        {showContact && !purged && visit.candidate_mobile ? (
          <DetailPair label="Mobile">{visit.candidate_mobile}</DetailPair>
        ) : null}
        {showContact && !purged && visit.candidate_email ? (
          <DetailPair label="Email">{visit.candidate_email}</DetailPair>
        ) : null}
        <DetailPair label="Location">{visit.interview_location}</DetailPair>
        <DetailPair label="Interviewer">{visit.interviewer_name}</DetailPair>
        <DetailPair label="Date">{formatDate(visit.interview_date)}</DetailPair>

        <DetailPair label="Scheduled">
          <span className="t-numeric">
            {formatRange(visit.scheduled_start_time, visit.expected_end_time)}
          </span>
        </DetailPair>
        <DetailPair label="Effective end">
          <span className="t-numeric">{formatTime(visit.effective_end_time)}</span>
        </DetailPair>
        <DetailPair label="Checked in">
          {visit.actual_check_in_time ? (
            <span className="t-numeric">
              {formatTime(visit.actual_check_in_time)}
              {visit.checked_in_by_name ? ` · ${visit.checked_in_by_name}` : ''}
            </span>
          ) : (
            <NotApplicable />
          )}
        </DetailPair>
        <DetailPair label="Checked out">
          {visit.actual_check_out_time ? (
            <span className="t-numeric">
              {formatTime(visit.actual_check_out_time)}
              {visit.checked_out_by_name ? ` · ${visit.checked_out_by_name}` : ''}
            </span>
          ) : (
            <NotApplicable />
          )}
        </DetailPair>
        <DetailPair label="On premises">
          {onPremises ? (
            <span className="t-numeric">{onPremises}</span>
          ) : (
            <NotApplicable />
          )}
        </DetailPair>
        <DetailPair label="Extensions">
          <ExtensionPips used={visit.extensions_used} max={maxExtensions} />
        </DetailPair>
        {isAdmin ? (
          <DetailPair label="Visit ID">
            <span className="t-numeric">{visit.id}</span>
          </DetailPair>
        ) : null}
      </DetailGrid>

      {visit.overstay_acknowledged_by_name ? (
        <p className="visit-detail__ack t-caption">
          <Icon name="check" size={14} />
          Overstay acknowledged by {visit.overstay_acknowledged_by_name}
          {visit.overstay_acknowledged_at
            ? ` at ${formatTime(visit.overstay_acknowledged_at)}`
            : ''}
        </p>
      ) : null}

      {/* Terminal states show no actions at all — not disabled ones. */}
      {actions && !isTerminal(visit.state) ? (
        <div className="visit-detail__actions">{actions}</div>
      ) : null}

      {isAdmin ? (
        <section className="visit-detail__audit">
          <h3 className="t-overline">
            <Icon name="list-tree" size={14} /> Audit trail
          </h3>
          {auditError ? (
            <p className="t-secondary">{auditError}</p>
          ) : (
            <Timeline events={audit ?? []} loading={auditLoading} />
          )}
        </section>
      ) : null}
    </Drawer>
  )
}
