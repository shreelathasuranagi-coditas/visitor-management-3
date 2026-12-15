/**
 * 03 — Register a candidate (`/register`, `/visits/:id/edit`).
 *
 * The single entry point into the system: BR-1 means this form is the only way
 * a person can later walk through the gate. So it has to be fast enough that an
 * interviewer actually uses it, and strict enough that the record is
 * trustworthy.
 *
 * Three things are structural rather than cosmetic:
 *
 *  - **The end time is computed, never entered** (FR-1.2). There is no
 *    end-time input on this form at all; the derived value is displayed live
 *    and recomputed server-side on submit regardless of what the client sends.
 *  - **The ID field cannot hold a full number** (BR-9) — see `IdLast4Input`.
 *  - **A duplicate warns, it never blocks** (FR-1.5). The interviewer can
 *    confirm straight through it.
 *
 * In edit mode, anything other than `EXPECTED` renders read-only with no edit
 * or cancel control for *any* role including Admin (BR-8) — and the server
 * refuses regardless.
 */

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { users as usersApi, visits as visitsApi } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate, formatTime, todayIso } from '../lib/time'
import {
  ID_PROOF_TYPES,
  type DuplicateMatch,
  type IdProofType,
  type User,
  type Visit,
} from '../lib/types'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/Modal'
import {
  Field,
  FieldRow,
  FieldSet,
  IdLast4Input,
  Input,
  Select,
} from '../components/Field'
import { InlineAlert, Skeleton, useToast } from '../components/Feedback'
import { StateBadge } from '../components/StateBadge'

const DURATION_CHIPS = [30, 45, 60, 90]

interface FormState {
  candidate_name: string
  candidate_mobile: string
  candidate_email: string
  id_proof_type: IdProofType
  id_proof_last4: string
  position_applied_for: string
  interview_date: string
  scheduled_start_time: string
  expected_duration_minutes: number
  interview_location: string
  interviewer_id: number | null
}

const EMPTY: FormState = {
  candidate_name: '',
  candidate_mobile: '',
  candidate_email: '',
  id_proof_type: 'Aadhaar',
  id_proof_last4: '',
  position_applied_for: '',
  interview_date: '',
  scheduled_start_time: '',
  expected_duration_minutes: 45,
  interview_location: '',
  interviewer_id: null,
}

export function Register() {
  const { id } = useParams<{ id: string }>()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()

  const [form, setForm] = useState<FormState>({
    ...EMPTY,
    interview_date: todayIso(),
  })
  const [existing, setExisting] = useState<Visit | null>(null)
  const [loading, setLoading] = useState(editing)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([])
  const [acknowledgedDuplicate, setAcknowledgedDuplicate] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [interviewers, setInterviewers] = useState<User[]>([])

  const errorRef = useRef<HTMLDivElement>(null)
  const isAdmin = user?.role === 'ADMIN'

  /* --- Load, in edit mode --------------------------------------------- */
  useEffect(() => {
    if (!editing || !id) return
    visitsApi
      .get(Number(id))
      .then((visit) => {
        setExisting(visit)
        setForm({
          candidate_name: visit.candidate_name ?? '',
          candidate_mobile: visit.candidate_mobile ?? '',
          candidate_email: visit.candidate_email ?? '',
          id_proof_type: visit.id_proof_type ?? 'Aadhaar',
          id_proof_last4: visit.id_proof_last4 ?? '',
          position_applied_for: visit.position_applied_for ?? '',
          interview_date: visit.interview_date.slice(0, 10),
          scheduled_start_time: formatTime(visit.scheduled_start_time),
          expected_duration_minutes: visit.expected_duration_minutes,
          interview_location: visit.interview_location,
          interviewer_id: visit.interviewer_id,
        })
      })
      .catch((err: Error) => setServerError(err.message))
      .finally(() => setLoading(false))
  }, [editing, id])

  /* Admin may register on another interviewer's behalf (FR-1.1). */
  useEffect(() => {
    if (!isAdmin) return
    usersApi
      .list({ role: 'INTERVIEWER', active: true })
      .then(setInterviewers)
      .catch(() => setInterviewers([]))
  }, [isAdmin])

  /* --- The advisory duplicate check (FR-1.5) ---------------------------
     It warns; it never blocks. "Register anyway" is a real path through it. */
  const { candidate_mobile: dupMobile, candidate_email: dupEmail } = form
  const dupDate = form.interview_date

  useEffect(() => {
    if (!dupDate || (!dupMobile && !dupEmail)) {
      setDuplicates([])
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      visitsApi
        .duplicateCheck(dupMobile, dupEmail, dupDate)
        .then((res) => {
          if (!cancelled) setDuplicates(res.matches)
        })
        .catch(() => {
          if (!cancelled) setDuplicates([])
        })
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [dupMobile, dupEmail, dupDate])

  useEffect(() => {
    if (serverError) errorRef.current?.focus()
  }, [serverError])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  /* --- The computed end time (FR-1.2) ---------------------------------- */
  const endTime = (() => {
    if (!form.scheduled_start_time) return null
    const [h, m] = form.scheduled_start_time.split(':').map(Number)
    if (Number.isNaN(h) || Number.isNaN(m)) return null
    const total = h * 60 + m + form.expected_duration_minutes
    const hh = String(Math.floor(total / 60) % 24).padStart(2, '0')
    const mm = String(total % 60).padStart(2, '0')
    return `${hh}:${mm}`
  })()

  const validate = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.candidate_name.trim()) next.candidate_name = 'Enter the candidate’s full name'
    if (!form.candidate_mobile.trim()) next.candidate_mobile = 'Enter a mobile number'
    if (!form.candidate_email.trim()) next.candidate_email = 'Enter an email address'
    if (form.id_proof_last4.length !== 4) next.id_proof_last4 = 'Enter the last 4 digits'
    if (!form.position_applied_for.trim()) next.position_applied_for = 'Enter the position applied for'
    if (!form.interview_location.trim()) next.interview_location = 'Enter the location or room'
    if (!form.scheduled_start_time) next.scheduled_start_time = 'Choose a start time'
    if (!form.interview_date) {
      next.interview_date = 'Choose a date'
    } else if (form.interview_date < todayIso()) {
      // The server rejects a past date too; this just says so sooner.
      next.interview_date = 'Choose today or a later date.'
    }
    if (form.expected_duration_minutes <= 0) {
      next.expected_duration_minutes = 'Enter a duration in minutes'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setServerError(null)
    if (!validate()) return

    setSubmitting(true)
    try {
      const body = {
        candidate_name: form.candidate_name.trim(),
        candidate_mobile: form.candidate_mobile.trim(),
        candidate_email: form.candidate_email.trim(),
        id_proof_type: form.id_proof_type,
        id_proof_last4: form.id_proof_last4,
        position_applied_for: form.position_applied_for.trim(),
        interview_date: form.interview_date,
        scheduled_start_time: form.scheduled_start_time,
        expected_duration_minutes: form.expected_duration_minutes,
        interview_location: form.interview_location.trim(),
        ...(isAdmin && form.interviewer_id
          ? { interviewer_id: form.interviewer_id }
          : {}),
      }

      if (editing && id) {
        await visitsApi.update(Number(id), body)
        toast.show('Registration updated.')
      } else {
        await visitsApi.create(body)
        toast.show(
          `${body.candidate_name} registered for ${formatDate(body.interview_date)}, ${body.scheduled_start_time}.`,
        )
      }
      navigate('/', { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setSubmitting(false)
    }
  }

  const cancelRegistration = async () => {
    if (!id) return
    setSubmitting(true)
    try {
      await visitsApi.cancel(Number(id))
      toast.show('Registration cancelled.')
      navigate('/', { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not cancel.')
      setCancelling(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="page register">
        <Skeleton height={32} width="40%" />
        <Skeleton height={240} />
      </div>
    )
  }

  /* --- Read-only: the visit has left EXPECTED (BR-8) -------------------- */
  if (existing && existing.state !== 'EXPECTED') {
    return (
      <div className="page register">
        <h2 className="t-page-title">Registration</h2>
        <InlineAlert tone="info" title="Registration details can no longer be changed">
          This visit is {existing.state === 'CHECKED_IN' ? 'checked in' : 'closed'}.
          Registration details were fixed when it left the expected state.
        </InlineAlert>
        <ReadOnlySummary visit={existing} />
        <Button onClick={() => navigate(-1)}>Back</Button>
      </div>
    )
  }

  return (
    <div className="page register">
      <div className="page-header">
        <div>
          <h2 className="t-page-title">
            {editing ? 'Edit registration' : 'Register a candidate'}
          </h2>
          <p className="t-secondary">
            They will appear on the security gate list for the date you choose.
          </p>
        </div>
      </div>

      {serverError ? (
        <div ref={errorRef} tabIndex={-1}>
          <InlineAlert tone="danger" assertive>
            {serverError}
          </InlineAlert>
        </div>
      ) : null}

      <form className="register__form" onSubmit={submit} noValidate>
        <FieldSet legend="Candidate">
          <Input
            label="Full name"
            required
            value={form.candidate_name}
            error={errors.candidate_name}
            onChange={(e) => set('candidate_name', e.target.value)}
          />
          <FieldRow>
            <Input
              label="Mobile number"
              type="tel"
              inputMode="tel"
              required
              value={form.candidate_mobile}
              error={errors.candidate_mobile}
              onChange={(e) => set('candidate_mobile', e.target.value)}
            />
            <Input
              label="Email address"
              type="email"
              required
              value={form.candidate_email}
              error={errors.candidate_email}
              onChange={(e) => set('candidate_email', e.target.value)}
            />
          </FieldRow>
        </FieldSet>

        <FieldSet legend="Identification">
          <FieldRow>
            <Select
              label="ID proof type"
              required
              value={form.id_proof_type}
              onChange={(e) => set('id_proof_type', e.target.value as IdProofType)}
            >
              {ID_PROOF_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
            <IdLast4Input
              value={form.id_proof_last4}
              onChange={(next) => set('id_proof_last4', next)}
              error={errors.id_proof_last4}
            />
          </FieldRow>
        </FieldSet>

        <FieldSet legend="Interview">
          <FieldRow>
            <Input
              label="Date"
              type="date"
              required
              min={todayIso()}
              value={form.interview_date}
              error={errors.interview_date}
              onChange={(e) => set('interview_date', e.target.value)}
            />
            <Input
              label="Start time"
              type="time"
              required
              value={form.scheduled_start_time}
              error={errors.scheduled_start_time}
              onChange={(e) => set('scheduled_start_time', e.target.value)}
            />
          </FieldRow>

          <Field
            label="Expected duration"
            hint="Minutes. This drives the expected end time."
            error={errors.expected_duration_minutes}
            required
          >
            {({ id: fieldId, describedBy }) => (
              <div className="duration">
                <input
                  id={fieldId}
                  className="control duration__input"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  aria-describedby={describedBy}
                  value={form.expected_duration_minutes}
                  onChange={(e) =>
                    set('expected_duration_minutes', Number(e.target.value))
                  }
                />
                <div className="duration__chips">
                  {DURATION_CHIPS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      className={`chip${form.expected_duration_minutes === minutes ? ' is-active' : ''}`}
                      onClick={() => set('expected_duration_minutes', minutes)}
                    >
                      {minutes}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Field>

          {/* Derived, announced, and never an input (FR-1.2). */}
          <p className="register__computed t-numeric" aria-live="polite">
            ⟶ Expected to end at {endTime ?? '—'}
          </p>

          <FieldRow>
            <Input
              label="Position applied for"
              required
              value={form.position_applied_for}
              error={errors.position_applied_for}
              onChange={(e) => set('position_applied_for', e.target.value)}
            />
            <Input
              label="Location / room"
              required
              value={form.interview_location}
              error={errors.interview_location}
              onChange={(e) => set('interview_location', e.target.value)}
            />
          </FieldRow>

          {isAdmin ? (
            <Select
              label="Interviewer"
              required
              value={form.interviewer_id ?? ''}
              onChange={(e) => set('interviewer_id', Number(e.target.value))}
            >
              <option value="">Choose an interviewer</option>
              {interviewers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.full_name}
                </option>
              ))}
            </Select>
          ) : (
            <Field label="Interviewer">
              {({ id: fieldId }) => (
                <input
                  id={fieldId}
                  className="control"
                  value={`${user?.full_name ?? ''} (you)`}
                  readOnly
                />
              )}
            </Field>
          )}
        </FieldSet>

        {/* Advisory. It never blocks — "Register anyway" is a real path. */}
        {duplicates.length > 0 && !acknowledgedDuplicate ? (
          <InlineAlert
            tone="warning"
            title="This candidate may already be registered"
            assertive
            actions={
              <>
                <Button
                  size="sm"
                  onClick={() => navigate(`/log?q=${encodeURIComponent(form.candidate_mobile)}`)}
                >
                  Review existing
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setAcknowledgedDuplicate(true)}
                >
                  Register anyway
                </Button>
              </>
            }
          >
            {duplicates.map((match) => (
              <p key={match.visit_id}>
                A candidate with this {match.matched_on} is already registered
                for {formatDate(match.interview_date)},{' '}
                {formatTime(match.scheduled_start_time)}, {match.interview_location}.
              </p>
            ))}
          </InlineAlert>
        ) : null}

        <div className="register__actions">
          {editing ? (
            <Button variant="danger" onClick={() => setCancelling(true)}>
              Cancel registration
            </Button>
          ) : (
            <Button onClick={() => navigate(-1)}>Cancel</Button>
          )}
          <Button type="submit" variant="primary" loading={submitting}>
            {editing ? 'Save changes' : 'Register candidate'}
          </Button>
        </div>
      </form>

      {cancelling && existing ? (
        <ConfirmDialog
          title={`Cancel the registration for ${existing.candidate_name}?`}
          consequence="This cannot be undone. The candidate will not be able to check in, and a new registration would be needed if they come."
          confirmLabel="Cancel registration"
          cancelLabel="Keep registration"
          busy={submitting}
          onCancel={() => setCancelling(false)}
          onConfirm={() => void cancelRegistration()}
        />
      ) : null}
    </div>
  )
}

function ReadOnlySummary({ visit }: { visit: Visit }) {
  return (
    <div className="card register__readonly">
      <div className="row" style={{ gap: 'var(--p-space-3)' }}>
        <h3 className="t-section-title">{visit.candidate_name}</h3>
        <StateBadge state={visit.state} />
      </div>
      <p className="t-secondary">
        {visit.position_applied_for} · {visit.interview_location}
      </p>
      <p className="t-numeric">
        {formatDate(visit.interview_date)} ·{' '}
        {formatTime(visit.scheduled_start_time)} →{' '}
        {formatTime(visit.expected_end_time)}
      </p>
    </div>
  )
}
