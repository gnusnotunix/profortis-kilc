import { useSyncExternalStore } from 'react'

export type ThemeMode = 'light' | 'dark'

const THEME_KEY = 'profortis:theme'
const THEME_EVENT = 'profortis:theme-updated'

export function getTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_KEY)
    return raw === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyTheme(mode: ThemeMode): void {
  document.documentElement.dataset.theme = mode
}

export function initTheme(): void {
  applyTheme(getTheme())
}

export function setTheme(mode: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, mode)
  } catch {
    // Игнорируем ограничения хранилища
  }
  applyTheme(mode)
  window.dispatchEvent(new CustomEvent(THEME_EVENT))
}

export function toggleTheme(): void {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark')
}

export function useTheme(): ThemeMode {
  return useSyncExternalStore(
    (onStoreChange) => {
      const handle = () => onStoreChange()
      window.addEventListener(THEME_EVENT, handle)
      window.addEventListener('storage', handle)
      return () => {
        window.removeEventListener(THEME_EVENT, handle)
        window.removeEventListener('storage', handle)
      }
    },
    () => getTheme(),
    () => 'light',
  )
}
