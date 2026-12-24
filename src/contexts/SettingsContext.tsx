import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_SETTINGS, type AppSettings } from '@shared/types'
import { useTheme } from '../hooks/useTheme'

interface SettingsContextValue {
  settings: AppSettings
  loaded: boolean
  update: (patch: Partial<AppSettings>) => Promise<void>
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useTheme(settings.theme)

  useEffect(() => {
    window.musicbox.getSettings().then((value) => {
      setSettings({ ...DEFAULT_SETTINGS, ...value })
      setLoaded(true)
    })
  }, [])

  const update = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch, eq: { ...prev.eq, ...(patch.eq ?? {}) } }
      void window.musicbox.saveSettings(next)
      return next
    })
  }, [])

  const value = useMemo(() => ({ settings, loaded, update }), [settings, loaded, update])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}
