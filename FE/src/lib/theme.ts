/**
 * Theme and density.
 *
 * Both are "system" by default and the token file already does the right thing
 * with no attribute set: it follows `prefers-color-scheme` for theme, and
 * switches to the gate profile on `pointer: coarse`. So the job here is only to
 * record and apply an *explicit* choice, and to get out of the way otherwise.
 */

export type ThemeChoice = 'system' | 'light' | 'dark'
export type DensityChoice = 'system' | 'office' | 'gate'

const THEME_KEY = 'gatehouse.theme'
const DENSITY_KEY = 'gatehouse.density'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    // Private windows and locked-down browsers both throw here. A stored
    // preference is a convenience, never a requirement.
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* Nothing to do — the choice simply does not survive the session. */
  }
}

export function getTheme(): ThemeChoice {
  const stored = read(THEME_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

export function getDensity(): DensityChoice {
  const stored = read(DENSITY_KEY)
  return stored === 'office' || stored === 'gate' ? stored : 'system'
}

export function setTheme(choice: ThemeChoice): void {
  const root = document.documentElement
  if (choice === 'system') {
    delete root.dataset.theme
    write(THEME_KEY, null)
  } else {
    root.dataset.theme = choice
    write(THEME_KEY, choice)
  }
}

export function setDensity(choice: DensityChoice): void {
  const root = document.documentElement
  if (choice === 'system') {
    delete root.dataset.density
    write(DENSITY_KEY, null)
  } else {
    root.dataset.density = choice
    write(DENSITY_KEY, choice)
  }
}

/** Applies the stored choices once, before first paint. */
export function initTheme(): void {
  setTheme(getTheme())
  setDensity(getDensity())
}

/** What the user is actually looking at right now, choices resolved. */
export function resolvedTheme(): 'light' | 'dark' {
  const choice = getTheme()
  if (choice !== 'system') return choice
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

export function resolvedDensity(): 'office' | 'gate' {
  const choice = getDensity()
  if (choice !== 'system') return choice
  return window.matchMedia('(pointer: coarse)').matches ? 'gate' : 'office'
}
