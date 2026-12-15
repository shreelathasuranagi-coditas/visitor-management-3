/**
 * Server configuration, read once and shared.
 *
 * The consent notice, the grace window, the extension increment, the cap and
 * the site timezone are all configuration (D-12, D-13, D-14). Rendering them
 * from here rather than writing them into components is what lets legal revise
 * the privacy wording, or operations move the end-of-day boundary, without a
 * code change.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import { config as configApi } from './api'
import { setSiteTimeZone } from './time'
import type { AppConfig } from './types'

/**
 * Used only before the first response lands, so nothing renders `undefined`.
 * Every value here is replaced by the server's; none of it is authoritative.
 */
const PENDING: AppConfig = {
  site_timezone: 'Asia/Kolkata',
  consent_notice: '',
  grace_minutes: 60,
  extension_minutes: 15,
  max_extensions: 2,
  poll_interval_seconds: 10,
  end_of_day_label: 'end of day',
}

const ConfigContext = createContext<AppConfig>(PENDING)

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig>(PENDING)

  useEffect(() => {
    let cancelled = false
    configApi
      .get()
      .then((next) => {
        if (cancelled) return
        setConfig(next)
        // Every timestamp on screen is rendered in this zone from here on.
        setSiteTimeZone(next.site_timezone)
      })
      .catch(() => {
        // The app is still usable; times fall back to the browser's zone and
        // the consent block renders empty rather than inventing wording.
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>
  )
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext)
}

/** Poll interval in milliseconds, as the dashboard and bell want it. */
export function usePollInterval(): number {
  return useConfig().poll_interval_seconds * 1000
}
