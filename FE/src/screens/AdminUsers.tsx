/**
 * 10 — User & role management (`/admin/users`). Admin only.
 *
 * There is no self-registration anywhere in this product: every account exists
 * because an Admin created it (§3.1). This screen is that path.
 *
 * **There is no delete control, and there will not be one.** Visits,
 * notifications and audit events reference users, and audit records can never
 * be removed (BR-11) — so accounts are deactivated, never deleted (users §6).
 *
 * The role-change consequence note is how users §4 reaches the screen: a role
 * change is forward-only. It never reassigns existing registrations and never
 * rewrites `actor_role` on past audit rows, and the note says so before the
 * Admin commits.
 */

import { useCallback, useEffect, useState, type FormEvent } from 'react'

import { users as usersApi } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate } from '../lib/time'
import type { Role, User } from '../lib/types'
import { Button } from '../components/Button'
import { DataTable, Td, Th } from '../components/DataTable'
import { ConfirmDialog, Drawer } from '../components/Modal'
import { Field, Input } from '../components/Field'
import { EmptyState, InlineAlert, Skeleton, useToast } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { ROLE_ICON, ROLE_LABEL } from '../lib/roles'
import { SearchField } from '../components/SearchField'

const ROLE_CARDS: { role: Role; description: string }[] = [
  {
    role: 'INTERVIEWER',
    description:
      'Registers their own candidates; extends their visits',
  },
  {
    role: 'SECURITY',
    description: 'Checks visitors in and out at the gate',
  },
  {
    role: 'ADMIN',
    description: 'Everything, plus users, audit and CSV export',
  },
]

/** The complexity rules, shown as a checklist that ticks as they are met. */
const PASSWORD_RULES = [
  { label: 'At least 12 characters', test: (v: string) => v.length >= 12 },
  { label: 'An uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { label: 'A lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { label: 'A number', test: (v: string) => /\d/.test(v) },
  { label: 'A symbol', test: (v: string) => /[^A-Za-z0-9]/.test(v) },
]

export function AdminUsers() {
  const { user: me } = useAuth()
  const toast = useToast()

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | ''>('')
  const [showInactive, setShowInactive] = useState(false)

  const [list, setList] = useState<User[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [deactivating, setDeactivating] = useState<User | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    usersApi
      .list({
        q: search || undefined,
        role: roleFilter || undefined,
        active: showInactive ? undefined : true,
      })
      .then((res) => {
        setList(res)
        setError(null)
      })
      .catch((err: Error) => setError(err.message))
  }, [search, roleFilter, showInactive])

  useEffect(load, [load])

  const deactivate = async () => {
    if (!deactivating) return
    setBusy(true)
    try {
      await usersApi.deactivate(deactivating.id)
      toast.show(`${deactivating.full_name} deactivated.`)
      setDeactivating(null)
      load()
    } catch (err) {
      toast.show(
        err instanceof Error ? err.message : 'Could not deactivate.',
        'danger',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="t-page-title">Users</h2>
        <div className="spacer" />
        <Button variant="primary" icon="plus" onClick={() => setEditing('new')}>
          Add user
        </Button>
      </div>

      <div className="filter-bar card">
        <div className="filter-bar__row">
          <SearchField
            value={search}
            onChange={setSearch}
            label="Search users by name or email"
            placeholder="Name or email"
          />
          <label className="filter-bar__interviewer">
            <span className="t-caption">Role</span>
            <select
              className="control"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as Role | '')}
            >
              <option value="">All roles</option>
              {ROLE_CARDS.map((card) => (
                <option key={card.role} value={card.role}>
                  {ROLE_LABEL[card.role]}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
            Show inactive
          </label>
        </div>
      </div>

      {error ? (
        <EmptyState icon="alert-triangle" headline="Couldn't load users.">
          {error}
        </EmptyState>
      ) : !list ? (
        <div className="card">
          <Skeleton height={32} />
          <Skeleton height={32} />
        </div>
      ) : (
        <DataTable
          caption="User accounts"
          empty={
            list.length === 0 ? (
              <EmptyState icon="users" headline="No users match this filter." />
            ) : undefined
          }
          head={
            <>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Role</Th>
              <Th>Status</Th>
              <Th>Actions</Th>
            </>
          }
        >
          {list.map((person) => (
            <tr key={person.id} className={person.is_active ? '' : 'is-inactive'}>
              <Td>
                <button
                  type="button"
                  className="data-table__row-button"
                  onClick={() => setEditing(person)}
                >
                  {person.full_name}
                </button>
              </Td>
              <Td>{person.email}</Td>
              <Td>
                <span className="role-chip">
                  <Icon name={ROLE_ICON[person.role]} size={14} />
                  {ROLE_LABEL[person.role]}
                </span>
              </Td>
              <Td>
                {/* Icon + word, never a coloured dot alone. */}
                <span className={`status-chip${person.is_active ? ' is-active' : ''}`}>
                  <Icon name={person.is_active ? 'check' : 'circle-slash'} size={14} />
                  {person.is_active ? 'Active' : 'Inactive'}
                </span>
              </Td>
              <Td>
                {person.is_active ? (
                  // Self-deactivation is refused — here and server-side.
                  person.id === me?.id ? (
                    <span className="t-caption">Your account</span>
                  ) : (
                    <Button size="sm" onClick={() => setDeactivating(person)}>
                      Deactivate
                    </Button>
                  )
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      void usersApi.activate(person.id).then(load)
                    }}
                  >
                    Activate
                  </Button>
                )}
              </Td>
            </tr>
          ))}
        </DataTable>
      )}

      {editing ? (
        <UserDrawer
          user={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
          }}
        />
      ) : null}

      {deactivating ? (
        <ConfirmDialog
          title={`Deactivate ${deactivating.full_name}?`}
          consequence="They won't be able to sign in. Their registrations, notifications and audit history stay exactly as they are. You can reactivate them later."
          confirmLabel="Deactivate"
          cancelLabel="Keep active"
          busy={busy}
          onCancel={() => setDeactivating(null)}
          onConfirm={() => void deactivate()}
        />
      ) : null}
    </div>
  )
}

function UserDrawer({
  user,
  onClose,
  onSaved,
}: {
  user: User | null
  onClose: () => void
  onSaved: () => void
}) {
  const creating = user === null
  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [role, setRole] = useState<Role>(user?.role ?? 'INTERVIEWER')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const roleChanged = !creating && user && role !== user.role
  const passwordOk = PASSWORD_RULES.every((rule) => rule.test(password))
  const unmet = PASSWORD_RULES.find((rule) => !rule.test(password))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (creating) {
        await usersApi.create({ full_name: fullName, email, role, password })
      } else {
        await usersApi.update(user.id, { full_name: fullName, email, role })
        if (password) await usersApi.setPassword(user.id, password)
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer title={creating ? 'Add user' : 'Edit user'} onClose={onClose}>
      <form className="stack" style={{ gap: 'var(--p-space-4)' }} onSubmit={save}>
        {error ? (
          <InlineAlert tone="danger" assertive>
            {error}
          </InlineAlert>
        ) : null}

        <Input
          label="Full name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Input
          label="Email address"
          type="email"
          required
          hint="Use the company email address. It is the sign-in identifier."
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <fieldset className="role-cards">
          <legend className="field__label">Role</legend>
          {ROLE_CARDS.map((card) => (
            <label
              key={card.role}
              className={`role-card${role === card.role ? ' is-selected' : ''}`}
            >
              <input
                type="radio"
                name="role"
                value={card.role}
                checked={role === card.role}
                onChange={() => setRole(card.role)}
              />
              <Icon name={ROLE_ICON[card.role]} size={20} />
              <span className="role-card__name t-body-strong">
                {ROLE_LABEL[card.role]}
              </span>
              <span className="role-card__desc t-caption">{card.description}</span>
            </label>
          ))}
        </fieldset>

        {/* Forward-only, and said plainly before the Admin commits. */}
        {roleChanged ? (
          <div className="role-consequence" role="status">
            <p className="t-body-strong">
              {user.full_name} will become {ROLE_LABEL[role]}.
            </p>
            <p className="t-secondary">
              Their existing registrations stay attributed to them, and past
              audit entries keep the role recorded at the time.
            </p>
          </div>
        ) : null}

        <Field
          label={creating ? 'Password' : 'Reset password'}
          hint={creating ? undefined : 'Leave blank to keep the current password.'}
          required={creating}
          error={creating && password && !passwordOk ? `Needs: ${unmet?.label}` : null}
        >
          {({ id, describedBy }) => (
            <input
              id={id}
              className="control"
              type="password"
              autoComplete="new-password"
              aria-describedby={describedBy}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        {password ? (
          <ul className="password-rules" aria-live="polite">
            {PASSWORD_RULES.map((rule) => {
              const met = rule.test(password)
              return (
                <li key={rule.label} className={met ? 'is-met' : ''}>
                  <Icon name={met ? 'check' : 'minus'} size={14} />
                  {rule.label}
                </li>
              )
            })}
          </ul>
        ) : null}

        <div className="register__actions">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            loading={busy}
            disabled={creating && !passwordOk}
          >
            {creating ? 'Create user' : 'Save changes'}
          </Button>
        </div>

        {!creating && user ? (
          <p className="t-caption">Created {formatDate(user.created_at)}</p>
        ) : null}
      </form>
    </Drawer>
  )
}
