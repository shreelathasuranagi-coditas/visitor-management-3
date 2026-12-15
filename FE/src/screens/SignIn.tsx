/**
 * 01 — Sign in (`/sign-in`).
 *
 * The only unauthenticated screen in the product. There is no self-registration
 * and no self-service password reset (auth spec §4), so this screen offers
 * neither — and says where to go instead, which is the administrator.
 *
 * The failure message is deliberately identical for a wrong password, an
 * unknown email and an inactive account. The server sends one message for all
 * three; this screen renders whatever it is given and never tries to be more
 * helpful, because "no account with that email" is an account-enumeration
 * oracle.
 */

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { ApiError } from '../lib/api'
import { homeRouteFor, useAuth } from '../lib/auth'
import { Button, IconButton } from '../components/Button'
import { Field } from '../components/Field'
import { InlineAlert } from '../components/Feedback'
import { Icon } from '../components/Icon'

export function SignIn() {
  const { user, loading, signIn, expired, clearExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [failure, setFailure] = useState<string | null>(null)
  const [throttled, setThrottled] = useState(false)
  const [busy, setBusy] = useState(false)

  const alertRef = useRef<HTMLDivElement>(null)

  // An error alert takes focus when it appears, so it is not missed.
  useEffect(() => {
    if (failure) alertRef.current?.focus()
  }, [failure])

  if (loading) return null
  if (user) return <Navigate to={homeRouteFor(user.role)} replace />

  const emailError =
    touched.email && !email.trim() ? 'Enter your email address' : null
  const passwordError =
    touched.password && !password ? 'Enter your password' : null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched({ email: true, password: true })
    if (!email.trim() || !password) return

    setBusy(true)
    setFailure(null)
    try {
      const me = await signIn(email.trim(), password)
      clearExpired()
      const from = (location.state as { from?: Location } | null)?.from
      navigate(from?.pathname ?? homeRouteFor(me.role), { replace: true })
    } catch (err) {
      // 429 is the throttle; everything else is the one non-revealing message.
      const throttle = err instanceof ApiError && err.status === 429
      setThrottled(throttle)
      setFailure(
        err instanceof ApiError && err.detail
          ? err.detail
          : "That email and password don't match an account.",
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="signin">
      <aside className="signin__brand">
        <p className="signin__wordmark">
          <Icon name="shield" size={28} />
          Gatehouse
        </p>
        <h2 className="t-display signin__promise">
          Know who is in the building, and why.
        </h2>
        <ul className="signin__points">
          <li>
            <Icon name="clipboard" size={18} />
            Every visitor registered before they arrive
          </li>
          <li>
            <Icon name="camera" size={18} />
            Photographed at the gate
          </li>
          <li>
            <Icon name="logout" size={18} />
            Checked out, or escalated
          </li>
        </ul>
      </aside>

      <main className="signin__main">
        <form className="signin__card card" onSubmit={submit} noValidate>
          <h1 className="t-page-title">Sign in</h1>
          <p className="t-secondary">Use your company email.</p>

          {expired ? (
            <InlineAlert tone="info">
              You were signed out after a period of inactivity. Sign in to
              continue.
            </InlineAlert>
          ) : null}

          {failure ? (
            <div ref={alertRef} tabIndex={-1}>
              <InlineAlert tone="danger" assertive>
                {throttled
                  ? 'Too many attempts. Try again in a few minutes.'
                  : failure}
              </InlineAlert>
            </div>
          ) : null}

          <Field label="Email" error={emailError} required>
            {({ id, describedBy }) => (
              <input
                id={id}
                className="control"
                type="email"
                autoComplete="username"
                autoFocus
                value={email}
                aria-describedby={describedBy}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              />
            )}
          </Field>

          <Field label="Password" error={passwordError} required>
            {({ id, describedBy }) => (
              <div className="signin__password">
                <input
                  id={id}
                  className="control"
                  type={reveal ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  aria-describedby={describedBy}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                />
                <IconButton
                  icon={reveal ? 'eye-off' : 'eye'}
                  label={reveal ? 'Hide password' : 'Show password'}
                  size="sm"
                  className="signin__reveal"
                  onClick={() => setReveal((r) => !r)}
                />
              </div>
            )}
          </Field>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            loading={busy}
            disabled={throttled || !email.trim() || !password}
          >
            Sign in
          </Button>

          {/* No "remember me", no "forgot password", no "create account". */}
          <p className="t-caption signin__help">
            Accounts are created by your administrator. Contact them for access
            or a password reset.
          </p>
        </form>
      </main>
    </div>
  )
}
