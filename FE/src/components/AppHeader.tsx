/**
 * App header (components.md F.1).
 *
 * One shell serves all three roles (NFR-1.1). The role changes the accent
 * stripe and the navigation, and nothing else — the stripe is identity, never
 * status, which is why it never uses a state colour.
 *
 * The bell is never hidden on small screens: FR-5.4 requires the unread badge
 * to be visible wherever the interviewer is.
 */

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../lib/auth'
import {
  getDensity,
  getTheme,
  setDensity,
  setTheme,
  type DensityChoice,
  type ThemeChoice,
} from '../lib/theme'
import type { Role } from '../lib/types'
import { Icon } from './Icon'
import { NotificationBell } from './NotificationBell'
import { ROLE_ICON, ROLE_LABEL } from '../lib/roles'

export function AppHeader({
  title,
  unreadCount,
  hasOverstay,
  onOpenNotifications,
  /** Security has no bell: their overstay channel is the dashboard alert. */
  showBell,
  children,
}: {
  title: string
  unreadCount: number
  hasOverstay: boolean
  onOpenNotifications: () => void
  showBell: boolean
  /** Search, or anything else the screen wants sticky in the header. */
  children?: React.ReactNode
}) {
  const { user } = useAuth()
  const role: Role = user?.role ?? 'INTERVIEWER'

  return (
    <header className={`app-header app-header--${role.toLowerCase()}`}>
      <span className="app-header__stripe" aria-hidden="true" />
      <div className="app-header__inner">
        <span className="app-header__wordmark">
          <Icon name="shield" size={20} />
          <span>Gatehouse</span>
        </span>
        <span className="app-header__divider" aria-hidden="true">
          ·
        </span>
        <h1 className="app-header__title t-section-title">{title}</h1>

        <div className="app-header__slot">{children}</div>

        {showBell ? (
          <NotificationBell
            unreadCount={unreadCount}
            hasOverstay={hasOverstay}
            onOpen={onOpenNotifications}
          />
        ) : null}

        <UserMenu />
      </div>
    </header>
  )
}

function UserMenu() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)

  const [theme, setThemeState] = useState<ThemeChoice>(getTheme)
  const [density, setDensityState] = useState<DensityChoice>(getDensity)

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null

  const chooseTheme = (choice: ThemeChoice) => {
    setTheme(choice)
    setThemeState(choice)
  }
  const chooseDensity = (choice: DensityChoice) => {
    setDensity(choice)
    setDensityState(choice)
  }

  return (
    <div className="user-menu" ref={wrap}>
      <button
        type="button"
        className="user-menu__trigger"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="user-menu__name">{user.full_name}</span>
        <Icon name="chevron-down" size={16} />
      </button>

      {open ? (
        <div className="user-menu__panel" role="menu">
          <div className="user-menu__identity">
            <p className="t-body-strong">{user.full_name}</p>
            <p className="t-caption">{user.email}</p>
            <p className="user-menu__role t-caption">
              <Icon name={ROLE_ICON[user.role]} size={14} />
              {ROLE_LABEL[user.role]}
            </p>
          </div>

          <ToggleGroup
            legend="Theme"
            value={theme}
            onChange={(v) => chooseTheme(v as ThemeChoice)}
            options={[
              { value: 'system', label: 'System', icon: 'monitor' },
              { value: 'light', label: 'Light', icon: 'sun' },
              { value: 'dark', label: 'Dark', icon: 'moon' },
            ]}
          />

          <ToggleGroup
            legend="Density"
            value={density}
            onChange={(v) => chooseDensity(v as DensityChoice)}
            options={[
              { value: 'system', label: 'Auto', icon: 'monitor' },
              { value: 'office', label: 'Office', icon: 'file-text' },
              { value: 'gate', label: 'Gate', icon: 'shield' },
            ]}
          />

          <button
            type="button"
            className="user-menu__item"
            role="menuitem"
            onClick={() => {
              void signOut().then(() => navigate('/sign-in', { replace: true }))
            }}
          >
            <Icon name="logout" size={18} />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  )
}

function ToggleGroup({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string
  value: string
  onChange: (next: string) => void
  options: { value: string; label: string; icon: 'monitor' | 'sun' | 'moon' | 'file-text' | 'shield' }[]
}) {
  return (
    <div className="toggle-group" role="group" aria-label={legend}>
      <span className="t-overline">{legend}</span>
      <div className="toggle-group__options">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`toggle-group__option${value === option.value ? ' is-active' : ''}`}
            onClick={() => onChange(option.value)}
            aria-pressed={value === option.value}
          >
            <Icon name={option.icon} size={16} />
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
