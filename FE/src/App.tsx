/**
 * The application shell and router.
 *
 * One shell serves all three roles (NFR-1.1). Routes are exactly those in
 * `design/screens/00-screen-inventory.md` §1, and each role lands where §2 says:
 * Interviewer `/`, Security `/gate`, Admin `/gate`.
 *
 * `<RequireRole>` keeps people out of destinations that would refuse them
 * anyway. It is a usability aid on top of server enforcement and never the
 * control itself — see `lib/auth.tsx`.
 */

import { useCallback, useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router-dom'

import { extensions, notifications as notificationsApi } from './lib/api'
import { AuthProvider, RequireAuth, RequireRole, homeRouteFor, useAuth } from './lib/auth'
import { ConfigProvider, usePollInterval } from './lib/config'
import { usePolling } from './lib/poll'
import type { AppNotification } from './lib/types'
import { AppHeader } from './components/AppHeader'
import { ToastProvider, useToast } from './components/Feedback'
import { Navigation } from './components/Navigation'
import {
  NotificationAnnouncer,
  NotificationPanel,
} from './components/NotificationBell'
import { CheckIn } from './screens/CheckIn'
import { GateDashboard } from './screens/GateDashboard'
import { InterviewerHome } from './screens/InterviewerHome'
import { Register } from './screens/Register'
import { Retention } from './screens/Retention'
import { SignIn } from './screens/SignIn'
import { Styleguide } from './screens/Styleguide'
import { AdminUsers } from './screens/AdminUsers'
import { VisitLog } from './screens/VisitLog'

/** The context title in the header, per route. */
function titleFor(pathname: string): string {
  if (pathname.startsWith('/gate/check-in')) return 'Check in'
  if (pathname.startsWith('/gate')) return 'Today at the gate'
  if (pathname.startsWith('/log')) return 'Visit log'
  if (pathname.startsWith('/register') || pathname.includes('/edit')) {
    return 'Register'
  }
  if (pathname.startsWith('/registrations')) return 'Registrations'
  if (pathname.startsWith('/admin/users')) return 'Users'
  if (pathname.startsWith('/admin/retention')) return 'Data retention'
  if (pathname.startsWith('/mine')) return 'My candidates'
  if (pathname.startsWith('/styleguide')) return 'Styleguide'
  return 'Today'
}

export interface ShellContext {
  search: string
  setSearch: (next: string) => void
}

function Shell() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const interval = usePollInterval()

  const [panelOpen, setPanelOpen] = useState(false)
  const [extendingId, setExtendingId] = useState<number | null>(null)
  const [panelError, setPanelError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  // Security has no bell: their overstay channel is the dashboard alert, not a
  // notification (notifications spec §3).
  const showBell = user?.role === 'INTERVIEWER' || user?.role === 'ADMIN'

  const fetchNotifications = useCallback(
    () => (showBell ? notificationsApi.list() : Promise.resolve(null)),
    [showBell],
  )
  const { data: feed, refresh: refreshFeed } = usePolling(
    fetchNotifications,
    interval,
  )

  const items = feed?.items ?? []
  const unread = feed?.unread_count ?? 0
  const hasOverstay = items.some(
    (item) => item.type === 'FINAL_OVERSTAY' && !item.is_read,
  )

  // Search belongs to the gate dashboard; clear it when leaving that route so
  // it does not silently narrow a view the guard comes back to.
  useEffect(() => {
    if (!location.pathname.startsWith('/gate')) setSearch('')
  }, [location.pathname])

  const extend = async (notification: AppNotification) => {
    setExtendingId(notification.id)
    setPanelError(null)
    try {
      await extensions.extend(notification.visit_id)
      await refreshFeed()
      toast.show(`${notification.candidate_name ?? 'Visit'} extended.`)
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : 'Extension refused.')
      await refreshFeed()
    } finally {
      setExtendingId(null)
    }
  }

  if (!user) return null

  const latest = items.find((item) => !item.is_read)

  return (
    <div className="shell">
      <AppHeader
        title={titleFor(location.pathname)}
        unreadCount={unread}
        hasOverstay={hasOverstay}
        showBell={showBell}
        onOpenNotifications={() => setPanelOpen(true)}
      />

      <NotificationAnnouncer latestType={latest?.type ?? null} />

      <div className="shell__body">
        <Navigation role={user.role} />

        <main className="shell__main">
          {/* The matched route renders here; the route table lives in <App>. */}
          <Outlet context={{ search, setSearch }} />
        </main>
      </div>

      {panelOpen && showBell ? (
        <NotificationPanel
          items={items}
          canExtend={user.role === 'INTERVIEWER' || user.role === 'ADMIN'}
          extendingId={extendingId}
          error={panelError}
          onClose={() => {
            setPanelOpen(false)
            setPanelError(null)
          }}
          onExtend={(notification) => void extend(notification)}
          onView={(visitId) => {
            setPanelOpen(false)
            navigate(`/log?visit=${visitId}`)
          }}
          onMarkAllRead={() => {
            void notificationsApi.markAllRead().then(refreshFeed)
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * The dashboard's search box lives in the shell header, so the two share state
 * through the outlet rather than lifting it into a context of its own.
 */
function GateDashboardRoute() {
  const { search, setSearch } = useOutletContext<ShellContext>()
  return <GateDashboard search={search} onSearchChange={setSearch} />
}

/** An unknown path lands the user wherever their role belongs. */
function LandOnRoleHome() {
  const { user } = useAuth()
  return <Navigate to={user ? homeRouteFor(user.role) : '/sign-in'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/sign-in" element={<SignIn />} />

              {/* Everything else sits inside the authenticated shell. The
                  role guards below are a usability aid; the server decides. */}
              <Route
                element={
                  <RequireAuth>
                    <Shell />
                  </RequireAuth>
                }
              >
                <Route index element={<InterviewerHome title="Today" />} />
                <Route
                  path="mine"
                  element={<InterviewerHome title="My candidates" />}
                />
                <Route
                  path="registrations"
                  element={
                    <RequireRole roles={['ADMIN']}>
                      <InterviewerHome title="Registrations" />
                    </RequireRole>
                  }
                />
                <Route
                  path="register"
                  element={
                    <RequireRole roles={['INTERVIEWER', 'ADMIN']}>
                      <Register />
                    </RequireRole>
                  }
                />
                <Route
                  path="visits/:id/edit"
                  element={
                    <RequireRole roles={['INTERVIEWER', 'ADMIN']}>
                      <Register />
                    </RequireRole>
                  }
                />
                <Route path="gate" element={<GateDashboardRoute />} />
                <Route
                  path="gate/check-in/:id"
                  element={
                    <RequireRole roles={['SECURITY', 'ADMIN']}>
                      <CheckIn />
                    </RequireRole>
                  }
                />
                <Route path="log" element={<VisitLog />} />
                <Route
                  path="admin/users"
                  element={
                    <RequireRole roles={['ADMIN']}>
                      <AdminUsers />
                    </RequireRole>
                  }
                />
                <Route
                  path="admin/retention"
                  element={
                    <RequireRole roles={['ADMIN']}>
                      <Retention />
                    </RequireRole>
                  }
                />
                <Route path="styleguide" element={<Styleguide />} />
                <Route path="*" element={<LandOnRoleHome />} />
              </Route>
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </ConfigProvider>
    </BrowserRouter>
  )
}
