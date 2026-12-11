import { create } from 'zustand'

export type ThemeMode = 'light' | 'dark'
export type DensityMode = 'comfortable' | 'compact'
export type AlertSeverityFilter = 'ALL' | 'WARNING_PLUS' | 'CRITICAL_ONLY'

interface PreferencesState {
  theme: ThemeMode
  density: DensityMode
  minAlertSeverity: AlertSeverityFilter
  showCriticalBanner: boolean
  probeIntervalMinutes: number
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  setDensity: (density: DensityMode) => void
  setMinAlertSeverity: (level: AlertSeverityFilter) => void
  setShowCriticalBanner: (show: boolean) => void
  setProbeIntervalMinutes: (mins: number) => void
  initTheme: () => void
}

const STORAGE_KEY = 'apiradar_ui_prefs'

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function savePrefs(state: Partial<PreferencesState>) {
  try {
    const current = loadPrefs()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...state }))
  } catch {
    // ignore storage errors
  }
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
    root.setAttribute('data-theme', 'dark')
  } else {
    root.classList.remove('dark')
    root.setAttribute('data-theme', 'light')
  }
}

const initial = loadPrefs()
const initialTheme: ThemeMode = initial.theme === 'dark' ? 'dark' : 'light'

export const useThemeStore = create<PreferencesState>((set, get) => ({
  theme: initialTheme,
  density: initial.density === 'compact' ? 'compact' : 'comfortable',
  minAlertSeverity: initial.minAlertSeverity || 'ALL',
  showCriticalBanner: initial.showCriticalBanner !== false,
  probeIntervalMinutes: Number(initial.probeIntervalMinutes) || 60,

  initTheme: () => {
    applyThemeToDom(get().theme)
  },

  setTheme: (theme) => {
    applyThemeToDom(theme)
    savePrefs({ theme })
    set({ theme })
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark'
    applyThemeToDom(next)
    savePrefs({ theme: next })
    set({ theme: next })
  },

  setDensity: (density) => {
    savePrefs({ density })
    set({ density })
  },

  setMinAlertSeverity: (minAlertSeverity) => {
    savePrefs({ minAlertSeverity })
    set({ minAlertSeverity })
  },

  setShowCriticalBanner: (showCriticalBanner) => {
    savePrefs({ showCriticalBanner })
    set({ showCriticalBanner })
  },

  setProbeIntervalMinutes: (probeIntervalMinutes) => {
    savePrefs({ probeIntervalMinutes })
    set({ probeIntervalMinutes })
  },
}))
