/**
 * 06 — Check-in flow (`/gate/check-in/:id`).
 *
 * Verify → Consent → Photo. Three steps, in order, none skippable, with the
 * photograph as a hard gate (BR-2). Designed for the phone first and the
 * desktop second — the reverse of every other screen here — because the target
 * is a guard, one-handed, in portrait, under sixty seconds (NFR-4.3).
 *
 * Two properties of this screen are load-bearing:
 *
 *  - **There is no upload affordance anywhere in it.** Not hidden, not
 *    disabled. FR-3.3 requires a live photograph, so the control that would
 *    accept anything else does not exist. See `CameraCaptureSheet`.
 *  - **The grace window is re-checked at confirmation**, not only on entry.
 *    The server decides it; if the window lapses mid-flow the confirmation is
 *    refused and this screen explains why, rather than quietly succeeding
 *    (FR-3.7, AC-4).
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { gate } from '../lib/api'
import { formatRange, formatTime } from '../lib/time'
import type { CheckInContext } from '../lib/types'
import { Button, IconButton } from '../components/Button'
import { CameraCaptureSheet } from '../components/CameraCaptureSheet'
import { ConsentBlock } from '../components/ConsentBlock'
import { DetailGrid, DetailPair } from '../components/DataTable'
import { InlineAlert, Skeleton, useToast } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { Stepper } from '../components/SearchField'

const STEPS = ['Verify', 'Consent', 'Photo']

export function CheckIn() {
  const { id } = useParams<{ id: string }>()
  const visitId = Number(id)
  const navigate = useNavigate()
  const toast = useToast()

  const [context, setContext] = useState<CheckInContext | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [consentShown, setConsentShown] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const blockRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    gate
      .checkInContext(visitId)
      .then((ctx) => {
        if (!cancelled) setContext(ctx)
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [visitId])

  useEffect(() => {
    if (loadError) blockRef.current?.focus()
  }, [loadError])

  const confirm = useCallback(
    async (photo: Blob) => {
      setSubmitting(true)
      setServerError(null)
      try {
        const visit = await gate.checkIn(visitId, photo, consentShown)
        toast.show(
          `${visit.candidate_name ?? 'Visitor'} checked in at ${formatTime(
            visit.actual_check_in_time,
          )}.`,
        )
        navigate('/gate', { replace: true })
      } catch (err) {
        // Refused at the last moment — the window lapsed, the state moved, the
        // session expired. Nothing partial has been written; the visit is still
        // EXPECTED and the guard is told why.
        setServerError(err instanceof Error ? err.message : 'Check-in refused.')
      } finally {
        setSubmitting(false)
      }
    },
    [visitId, consentShown, navigate, toast],
  )

  if (loadError) {
    return (
      <div className="page checkin">
        <div ref={blockRef} tabIndex={-1}>
          <InlineAlert tone="danger" title="Can't check this visitor in" assertive>
            {loadError}
          </InlineAlert>
        </div>
        <Button onClick={() => navigate('/gate')}>Back to the gate list</Button>
      </div>
    )
  }

  if (!context) {
    return (
      <div className="page checkin">
        <Skeleton height={28} width="40%" />
        <Skeleton height={180} />
      </div>
    )
  }

  /* --- Blocked before the flow can even start --------------------------- */

  if (context.state !== 'EXPECTED') {
    return (
      <div className="page checkin">
        <InlineAlert tone="warning" title="This visitor isn't expected" assertive>
          {context.state === 'CHECKED_IN' ||
          context.state === 'OVERDUE' ||
          context.state === 'EXTENDED' ||
          context.state === 'OVERSTAY'
            ? 'This visitor is already checked in.'
            : 'This visit is closed and cannot be checked in.'}
        </InlineAlert>
        <Button variant="primary" onClick={() => navigate('/gate')}>
          Back to the gate list
        </Button>
      </div>
    )
  }

  if (!context.window_open) {
    return (
      <div className="page checkin">
        <InlineAlert tone="danger" title="Check-in isn't open yet" assertive>
          {context.window_closed_reason ??
            (context.window_opens_at
              ? `Check-in opens at ${formatTime(context.window_opens_at)}, 60 minutes before the scheduled start of ${formatTime(context.scheduled_start_time)}.`
              : 'Check-in is closed for this date.')}
        </InlineAlert>
        <p className="t-secondary">
          Try again then, or ask the interviewer to reschedule.
        </p>
        <Button variant="primary" onClick={() => navigate('/gate')}>
          Back to the gate list
        </Button>
      </div>
    )
  }

  return (
    <div className="checkin">
      <header className="checkin__bar">
        <IconButton
          icon="arrow-left"
          label="Back to the gate list"
          onClick={() => navigate('/gate')}
        />
        <h1 className="t-section-title">Check in</h1>
        <span className="spacer" />
        <span className="t-caption">
          Step {step + 1} of {STEPS.length}
        </span>
      </header>

      <div className="checkin__sheet">
        <Stepper steps={STEPS} current={step} />

        {step === 0 ? (
          <VerifyStep context={context} />
        ) : step === 1 ? (
          <ConsentBlock
            notice={context.consent_notice}
            checked={consentShown}
            onChange={setConsentShown}
          />
        ) : (
          <CameraCaptureSheet
            onConfirm={confirm}
            onBack={() => navigate('/gate')}
            submitting={submitting}
            serverError={serverError}
          />
        )}
      </div>

      {/* Sticky footer in the thumb zone; nothing destructive sits beside it. */}
      {step < 2 ? (
        <footer className="checkin__footer">
          {step === 1 && !consentShown ? (
            <p className="t-caption checkin__blocked">
              Tick the confirmation to continue.
            </p>
          ) : null}
          <Button
            variant="primary"
            size="lg"
            block
            disabled={step === 1 && !consentShown}
            onClick={() => setStep((s) => s + 1)}
          >
            {step === 0 ? 'Details match' : 'Continue to photo'}
          </Button>
        </footer>
      ) : null}
    </div>
  )
}

/**
 * Step 1 — Verify (FR-3.2).
 *
 * The details the guard compares against the person and their physical ID.
 * Only the last four ID digits appear, because only the last four exist (BR-9).
 * No automated matching happens and the copy says so — verification is the
 * guard's judgement, and the interface must not imply the system has checked
 * anything.
 */
function VerifyStep({ context }: { context: CheckInContext }) {
  return (
    <section className="checkin__verify">
      <h2 className="t-display checkin__name">{context.candidate_name}</h2>
      <p className="t-secondary">{context.position_applied_for}</p>

      <DetailGrid>
        <DetailPair label="ID proof">
          {context.id_proof_type} ••••{context.id_proof_last4}
        </DetailPair>
        <DetailPair label="Interviewer">{context.interviewer_name}</DetailPair>
        <DetailPair label="Location">{context.interview_location}</DetailPair>
        <DetailPair label="Scheduled">
          <span className="t-numeric">
            {formatRange(context.scheduled_start_time, context.expected_end_time)}
          </span>
        </DetailPair>
      </DetailGrid>

      <p className="checkin__guidance">
        <Icon name="info" size={18} />
        Check the person in front of you against these details and their
        physical ID.
      </p>
    </section>
  )
}
