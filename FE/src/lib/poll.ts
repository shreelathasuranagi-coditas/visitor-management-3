/**
 * Automatic refresh (FR-2.6, NFR-2.2).
 *
 * The observable contract is the whole of it: a change is visible within 30
 * seconds with no manual reload. Ten seconds leaves room for a slow response
 * and still clears the bound comfortably.
 *
 * What matters as much as the refreshing is what refreshing must *not* do. A
 * guard is mid-interaction on a phone at a doorway; the data underneath them
 * may change, but their place on the page may not. So: focus is never moved,
 * scroll is never reset, and in-progress search text is never cleared. This
 * hook replaces a value and nothing else (security-dashboard §4.6).
 */

import { useCallback, useEffect, useRef, useState } from 'react'

export interface PollingResult<T> {
  data: T | null
  /** True only for the first load. A refresh never shows a skeleton again. */
  loading: boolean
  error: string | null
  /** Re-reads immediately — after an action, where waiting would feel broken. */
  refresh: () => Promise<void>
}

export function usePolling<T>(
  fetcher: () => Promise<T>,
  intervalMs = 10_000,
): PollingResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // The fetcher usually closes over search text or filters and so changes
  // identity on every keystroke. Holding it in a ref keeps the timer stable:
  // typing must not restart the poll, and must not be cleared by one landing.
  // The ref is updated in an effect, never during render.
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  }, [fetcher])

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const run = useCallback(async () => {
    try {
      const next = await fetcherRef.current()
      if (!mounted.current) return
      // Replace the data. Touch nothing else — no focus, no scroll, no state
      // belonging to whatever the user is part-way through.
      setData(next)
      setError(null)
    } catch (err) {
      if (!mounted.current) return
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      // Existing data deliberately stays on screen: a lost connection must not
      // blank the gate list (NFR-4.1).
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void run()

    let timer: number | undefined

    const start = () => {
      if (timer !== undefined) return
      timer = window.setInterval(() => void run(), intervalMs)
    }
    const stop = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }

    const onVisibility = () => {
      if (document.hidden) {
        // A background tab is nobody's working view. Polling it is waste.
        stop()
      } else {
        // Coming back, the view may be minutes stale — read once immediately
        // rather than making the user wait out an interval.
        void run()
        start()
      }
    }

    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [run, intervalMs])

  return { data, loading, error, refresh: run }
}

/**
 * A local one-second tick, for countdowns.
 *
 * Countdowns re-render against the clock; *state* only ever changes from server
 * data (components.md C.1). This drives the former and never the latter.
 */
export function useTick(intervalMs = 1_000): number {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return tick
}
