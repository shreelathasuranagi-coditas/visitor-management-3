/**
 * Navigation (components.md F.2).
 *
 * Destinations are role-scoped strictly to the §3 capability matrix. This is a
 * usability aid and only that: every one of these routes is enforced again
 * server-side (NFR-3.2), and hiding a link has never been the control. An
 * interviewer who types `/admin/users` is refused by the server, not by this
 * list.
 *
 * Left rail at `lg`+, bottom tab bar below `md` — capped at four destinations
 * there, which is why the rail's fuller list collapses rather than scrolls.
 */

import { NavLink } from 'react-router-dom'

import type { Role } from '../lib/types'
import { Icon, type IconName } from './Icon'

interface Destination {
  to: string
  label: string
  icon: IconName
  /** Shown in the bottom tab bar below `md` (four at most). */
  primary?: boolean
  end?: boolean
}

const DESTINATIONS: Record<Role, Destination[]> = {
  INTERVIEWER: [
    { to: '/', label: 'Today', icon: 'home', primary: true, end: true },
    { to: '/mine', label: 'My candidates', icon: 'users', primary: true },
    { to: '/register', label: 'Register', icon: 'clipboard', primary: true },
    { to: '/log', label: 'Visit log', icon: 'file-text', primary: true },
  ],
  SECURITY: [
    { to: '/gate', label: 'Gate', icon: 'shield', primary: true },
    { to: '/log', label: 'Visit log', icon: 'file-text', primary: true },
  ],
  ADMIN: [
    { to: '/gate', label: 'Gate', icon: 'shield', primary: true },
    { to: '/registrations', label: 'Registrations', icon: 'clipboard' },
    { to: '/log', label: 'Visit log', icon: 'file-text', primary: true },
    { to: '/admin/users', label: 'Users', icon: 'users', primary: true },
    { to: '/admin/retention', label: 'Retention', icon: 'archive', primary: true },
  ],
}

export function Navigation({ role }: { role: Role }) {
  const destinations = DESTINATIONS[role]
  const tabs = destinations.filter((d) => d.primary).slice(0, 4)

  return (
    <>
      <nav className="rail" aria-label="Main">
        <ul>
          {destinations.map((d) => (
            <li key={d.to}>
              <NavLink
                to={d.to}
                end={d.end}
                className={({ isActive }) =>
                  `rail__link${isActive ? ' is-active' : ''}`
                }
              >
                <Icon name={d.icon} size={20} />
                <span>{d.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <nav className="tabbar" aria-label="Main">
        <ul>
          {tabs.map((d) => (
            <li key={d.to}>
              <NavLink
                to={d.to}
                end={d.end}
                className={({ isActive }) =>
                  `tabbar__link${isActive ? ' is-active' : ''}`
                }
              >
                <Icon name={d.icon} size={22} />
                <span>{d.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}

