/**
 * Styleguide (`/styleguide`).
 *
 * Every component in the inventory, rendered once, so the whole library can be
 * checked in both themes and both densities from one page (T-12.1's done-when).
 * Use the theme and density toggles in the user menu to switch.
 *
 * This is a development surface, not a product screen — it is not in the
 * navigation for any role and it reads no server data.
 */

import { useState } from 'react'

import { ALL_STATES, STATE_META } from '../lib/states'
import type { AuditEvent, Visit } from '../lib/types'
import { Button, DisabledAction, IconButton } from '../components/Button'
import { CountdownMeter } from '../components/CountdownMeter'
import { DataTable, DetailGrid, DetailPair, NotApplicable, PurgedCell, Td, Th } from '../components/DataTable'
import { ExtensionControl, ExtensionPips } from '../components/ExtensionControl'
import {
  EmptyState,
  InlineAlert,
  OfflineBanner,
  RowSkeletons,
  Skeleton,
  useToast,
} from '../components/Feedback'
import { Field, FieldRow, FieldSet, IdLast4Input, Input, Select } from '../components/Field'
import { GroupSection } from '../components/GroupSection'
import { Icon, ICON_NAMES } from '../components/Icon'
import { ConfirmDialog, Drawer, Modal } from '../components/Modal'
import { OverstayBanner } from '../components/OverstayBanner'
import { SearchField, Stepper } from '../components/SearchField'
import { StatStrip } from '../components/StatStrip'
import { StateBadge } from '../components/StateBadge'
import { Timeline } from '../components/Timeline'
import { VisitorRow } from '../components/VisitorRow'

function minutesFromNow(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString()
}

const SAMPLE: Visit = {
  id: 1,
  candidate_name: 'Priya Nair',
  candidate_mobile: '+919800000021',
  candidate_email: 'priya.n@example.com',
  id_proof_type: 'Aadhaar',
  id_proof_last4: '7412',
  position_applied_for: 'Senior Engineer',
  interview_date: new Date().toISOString(),
  scheduled_start_time: minutesFromNow(-60),
  expected_duration_minutes: 45,
  expected_end_time: minutesFromNow(-15),
  effective_end_time: minutesFromNow(-12),
  interview_location: 'Room 4B',
  interviewer_id: 2,
  interviewer_name: 'A. Mehta',
  state: 'OVERDUE',
  extensions_used: 1,
  actual_check_in_time: minutesFromNow(-52),
  checked_in_by_name: 'R. Kumar',
  photo_ref: null,
  has_photo: false,
  actual_check_out_time: null,
  checked_out_by_name: null,
  overstay_flagged_at: null,
  overstay_acknowledged_by_name: null,
  overstay_acknowledged_at: null,
  is_purged: false,
  created_at: minutesFromNow(-2000),
}

const AUDIT: AuditEvent[] = [
  {
    id: 1,
    visit_id: 1,
    event_type: 'REGISTRATION_CREATED',
    from_state: null,
    to_state: 'EXPECTED',
    actor_name: 'A. Mehta',
    actor_role: 'INTERVIEWER',
    event_at: minutesFromNow(-2000),
    detail: null,
  },
  {
    id: 2,
    visit_id: 1,
    event_type: 'CHECKED_IN',
    from_state: 'EXPECTED',
    to_state: 'CHECKED_IN',
    actor_name: 'R. Kumar',
    actor_role: 'SECURITY',
    event_at: minutesFromNow(-52),
    detail: null,
  },
  {
    id: 3,
    visit_id: 1,
    event_type: 'MARKED_OVERDUE',
    from_state: 'CHECKED_IN',
    to_state: 'OVERDUE',
    actor_name: null,
    actor_role: null,
    event_at: minutesFromNow(-15),
    detail: null,
  },
  {
    id: 4,
    visit_id: 1,
    event_type: 'EXTENSION_GRANTED',
    from_state: 'OVERDUE',
    to_state: 'EXTENDED',
    actor_name: 'A. Mehta',
    actor_role: 'INTERVIEWER',
    event_at: minutesFromNow(-14),
    detail: '+15 min',
  },
]

export function Styleguide() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [idDigits, setIdDigits] = useState('7412')
  const [step, setStep] = useState(1)
  const [modal, setModal] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [drawer, setDrawer] = useState(false)

  return (
    <div className="page styleguide">
      <div className="page-header">
        <div>
          <h2 className="t-page-title">Gatehouse styleguide</h2>
          <p className="t-secondary">
            Every component, once. Switch theme and density from the user menu
            to check both of each.
          </p>
        </div>
      </div>

      <Section title="Visit states">
        <p className="t-secondary">
          Colour + icon + plain word, on every one. The dashboard stays readable
          with colour perception removed.
        </p>
        <div className="styleguide__wrap">
          {ALL_STATES.map((state) => (
            <StateBadge key={state} state={state} />
          ))}
        </div>
        <div className="styleguide__wrap">
          {ALL_STATES.map((state) => (
            <span key={state} className="t-caption">
              {state} → {STATE_META[state].label} ({STATE_META[state].group})
            </span>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="styleguide__wrap">
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="link">Link</Button>
          <Button variant="primary" loading>
            Loading
          </Button>
          <Button disabled>Disabled</Button>
          <IconButton icon="search" label="Search" />
        </div>
        <div className="styleguide__wrap">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
        <DisabledAction
          label="Extend 15 min"
          reason="No extensions remain (2 of 2 used). Security has been alerted."
        />
      </Section>

      <Section title="Form controls">
        <FieldSet legend="Candidate">
          <Input label="Full name" required defaultValue="Priya Nair" />
          <FieldRow>
            <Input label="Mobile number" type="tel" defaultValue="+91 98XXXXXX21" />
            <Input
              label="Email address"
              type="email"
              error="Enter a valid email address"
              defaultValue="not-an-email"
            />
          </FieldRow>
          <FieldRow>
            <Select label="ID proof type" defaultValue="Aadhaar">
              <option>Aadhaar</option>
              <option>PAN</option>
            </Select>
            <IdLast4Input value={idDigits} onChange={setIdDigits} />
          </FieldRow>
          <Field label="Read-only" hint="Interviewer is fixed to the signed-in user">
            {({ id }) => (
              <input id={id} className="control" value="A. Mehta (you)" readOnly />
            )}
          </Field>
        </FieldSet>
        <SearchField value={search} onChange={setSearch} label="Search" placeholder="Name or mobile" />
      </Section>

      <Section title="Stat strip">
        <StatStrip inside={7} expected={12} overstays={1} />
        <StatStrip inside={4} expected={9} overstays={0} />
      </Section>

      <Section title="Overstay banner">
        <OverstayBanner count={2} onAcknowledge={() => toast.show('Acknowledged.')} />
        <OverstayBanner
          count={1}
          acknowledgedBy="R. Kumar"
          acknowledgedAt={minutesFromNow(-5)}
        />
      </Section>

      <Section title="Visitor rows and groups">
        <GroupSection title="Inside" count={3} collapsible={false} note="3 people in the building right now">
          <VisitorRow
            visit={{ ...SAMPLE, state: 'OVERSTAY', extensions_used: 2 }}
            action={<Button size="lg">Check out</Button>}
          />
          <VisitorRow visit={SAMPLE} action={<Button size="lg">Check out</Button>} />
          <VisitorRow
            visit={{
              ...SAMPLE,
              id: 3,
              state: 'CHECKED_IN',
              candidate_name: 'Dev Iyer',
              effective_end_time: minutesFromNow(52),
            }}
            action={<Button size="lg">Check out</Button>}
          />
        </GroupSection>
        <GroupSection title="Completed" count={2}>
          <VisitorRow
            visit={{
              ...SAMPLE,
              id: 4,
              state: 'CHECKED_OUT',
              candidate_name: 'Kiran S.',
              actual_check_out_time: minutesFromNow(-5),
            }}
          />
          <VisitorRow
            visit={{
              ...SAMPLE,
              id: 5,
              state: 'NO_SHOW',
              candidate_name: null,
              is_purged: true,
              actual_check_in_time: null,
            }}
          />
        </GroupSection>
      </Section>

      <Section title="Countdown and extensions">
        <div className="styleguide__wrap">
          <CountdownMeter
            effectiveEnd={minutesFromNow(25)}
            scheduledStart={minutesFromNow(-20)}
            state="CHECKED_IN"
          />
          <CountdownMeter
            effectiveEnd={minutesFromNow(6)}
            scheduledStart={minutesFromNow(-39)}
            state="CHECKED_IN"
          />
          <CountdownMeter
            effectiveEnd={minutesFromNow(-12)}
            scheduledStart={minutesFromNow(-57)}
            state="OVERDUE"
          />
        </div>
        <div className="styleguide__wrap">
          <ExtensionPips used={0} max={2} />
          <ExtensionPips used={1} max={2} />
          <ExtensionPips used={2} max={2} />
        </div>
        <ExtensionControl state="OVERDUE" extensionsUsed={1} onExtend={() => {}} permitted />
        <ExtensionControl state="OVERDUE" extensionsUsed={2} onExtend={() => {}} permitted />
        <ExtensionControl state="OVERSTAY" extensionsUsed={2} onExtend={() => {}} permitted />
      </Section>

      <Section title="Stepper">
        <Stepper steps={['Verify', 'Consent', 'Photo']} current={step} />
        <div className="styleguide__wrap">
          <Button onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</Button>
          <Button onClick={() => setStep((s) => Math.min(2, s + 1))}>Next</Button>
        </div>
      </Section>

      <Section title="Feedback">
        <InlineAlert tone="info" title="Check-in opens at 09:00">
          60 minutes before the scheduled start of 10:00. Try again then, or ask
          the interviewer to reschedule.
        </InlineAlert>
        <InlineAlert tone="success" title="Checked in">
          Priya Nair checked in at 09:52.
        </InlineAlert>
        <InlineAlert
          tone="warning"
          title="This candidate may already be registered"
          actions={
            <>
              <Button size="sm">Review existing</Button>
              <Button variant="primary" size="sm">
                Register anyway
              </Button>
            </>
          }
        >
          A candidate with this mobile number is already registered for Mon 15
          Dec, 13:00, Room 2A.
        </InlineAlert>
        <InlineAlert tone="danger" title="Can't use the camera">
          A photograph is required, so this visitor can&rsquo;t be checked in
          until the camera works.
        </InlineAlert>
        <OfflineBanner message="Can't reach the system. Use the paper register at the gate." />
        <div className="styleguide__wrap">
          <Button onClick={() => toast.show('Priya Nair checked in at 09:52.')}>
            Show toast
          </Button>
          <Button onClick={() => setModal(true)}>Open modal</Button>
          <Button onClick={() => setConfirm(true)}>Open confirmation</Button>
          <Button onClick={() => setDrawer(true)}>Open drawer</Button>
        </div>
      </Section>

      <Section title="Empty and loading">
        <EmptyState
          icon="calendar"
          headline="Nothing scheduled today."
          action={<Button variant="primary">Register a candidate</Button>}
        >
          Registrations made by interviewers appear here automatically.
        </EmptyState>
        <RowSkeletons count={2} />
        <Skeleton height={32} width="60%" />
      </Section>

      <Section title="Table and detail pairs">
        <DataTable
          caption="Sample"
          head={
            <>
              <Th>Candidate</Th>
              <Th>Interviewer</Th>
              <Th>State</Th>
              <Th numeric>Time</Th>
            </>
          }
        >
          <tr>
            <Td>Priya Nair</Td>
            <Td>A. Mehta</Td>
            <Td>
              <StateBadge state="CHECKED_OUT" size="sm" />
            </Td>
            <Td numeric>1h 12m</Td>
          </tr>
          <tr>
            <Td>
              <PurgedCell />
            </Td>
            <Td>S. Rao</Td>
            <Td>
              <StateBadge state="CHECKED_OUT" size="sm" />
            </Td>
            <Td numeric>55m</Td>
          </tr>
          <tr>
            <Td>Meera Rao</Td>
            <Td>A. Mehta</Td>
            <Td>
              <StateBadge state="NO_SHOW" size="sm" />
            </Td>
            <Td numeric>
              <NotApplicable />
            </Td>
          </tr>
        </DataTable>

        <DetailGrid>
          <DetailPair label="ID proof">Aadhaar ••••7412</DetailPair>
          <DetailPair label="Interviewer">A. Mehta</DetailPair>
          <DetailPair label="Location">Room 4B</DetailPair>
          <DetailPair label="Scheduled">
            <span className="t-numeric">09:45 → 10:30</span>
          </DetailPair>
        </DetailGrid>
      </Section>

      <Section title="Audit timeline">
        <Timeline events={AUDIT} />
      </Section>

      <Section title="Icons">
        <div className="styleguide__icons">
          {ICON_NAMES.map((name) => (
            <span key={name} className="styleguide__icon">
              <Icon name={name} size={22} />
              <span className="t-caption">{name}</span>
            </span>
          ))}
        </div>
      </Section>

      {modal ? (
        <Modal
          title="Export visit log"
          onClose={() => setModal(false)}
          footer={
            <>
              <Button onClick={() => setModal(false)}>Cancel</Button>
              <Button variant="primary" icon="download">
                Download CSV
              </Button>
            </>
          }
        >
          <p>A plain modal with a footer.</p>
        </Modal>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title="Check out Priya Nair?"
          consequence="This can't be undone. If they come back, they'll need a new registration."
          confirmLabel="Check out"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false)
            toast.show('Priya Nair checked out at 11:04 · 1h 12m on premises.')
          }}
        />
      ) : null}

      {drawer ? (
        <Drawer title="Visit detail" onClose={() => setDrawer(false)}>
          <DetailGrid>
            <DetailPair label="Location">Room 4B</DetailPair>
            <DetailPair label="Interviewer">A. Mehta</DetailPair>
          </DetailGrid>
          <Timeline events={AUDIT} />
        </Drawer>
      ) : null}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="styleguide__section">
      <h3 className="t-section-title">{title}</h3>
      {children}
    </section>
  )
}
