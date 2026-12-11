import { useSyncExternalStore } from 'react'

const AVATAR_EVENT = 'profortis:student-avatar-updated'
export const SUBSCRIPTIONS_UPDATED_EVENT =
  'profortis:student-subscriptions-updated'

function storageKey(userId: string): string {
  return `profortis:student-avatar:${userId}`
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'У'
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

export function getStudentAvatar(userId: string): string | null {
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) return null
    if (raw.startsWith('https://') || raw.startsWith('data:image/')) {
      return raw
    }
    return null
  } catch {
    return null
  }
}

export function setStudentAvatar(userId: string, value: string | null): void {
  try {
    if (value) {
      window.localStorage.setItem(storageKey(userId), value)
    } else {
      window.localStorage.removeItem(storageKey(userId))
    }
  } catch {
    // Игнорируем переполнение или запрет localStorage
  }
  window.dispatchEvent(new CustomEvent(AVATAR_EVENT))
}

export function useStudentAvatar(userId: string | undefined): string | null {
  return useSyncExternalStore(
    (onStoreChange) => {
      const handleStorage = () => onStoreChange()
      window.addEventListener(AVATAR_EVENT, handleStorage)
      window.addEventListener('storage', handleStorage)
      return () => {
        window.removeEventListener(AVATAR_EVENT, handleStorage)
        window.removeEventListener('storage', handleStorage)
      }
    },
    () => (userId ? getStudentAvatar(userId) : null),
    () => null,
  )
}

export function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Выберите файл изображения (PNG, JPG, WebP).'))
  }
  if (file.size > 5 * 1024 * 1024) {
    return Promise.reject(new Error('Размер изображения не должен превышать 5 МБ.'))
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Не удалось обработать изображение.'))
          return
        }
        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      } catch {
        reject(new Error('Не удалось обработать изображение.'))
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Не удалось прочитать изображение.'))
    }
    img.src = url
  })
}

export function notifySubscriptionsUpdated(): void {
  window.dispatchEvent(new CustomEvent(SUBSCRIPTIONS_UPDATED_EVENT))
}

export interface StudentDemoTariff {
  key: '240k' | '360k'
  title: string
  priceLabel: string
  activatedAt: string
  expiresAt: string
}

function tariffStorageKey(userId: string): string {
  return `profortis:student-tariff:${userId}`
}

let cachedTariffKey = ''
let cachedTariffRaw: string | null = null
let cachedTariffParsed: StudentDemoTariff | null = null

export function getStudentDemoTariff(userId: string): StudentDemoTariff | null {
  try {
    const key = tariffStorageKey(userId)
    const raw = window.localStorage.getItem(key)
    if (key === cachedTariffKey && raw === cachedTariffRaw) {
      return cachedTariffParsed
    }
    cachedTariffKey = key
    cachedTariffRaw = raw
    if (!raw) {
      cachedTariffParsed = null
      return null
    }
    const parsed = JSON.parse(raw) as Partial<StudentDemoTariff>
    if (
      (parsed.key === '240k' || parsed.key === '360k') &&
      typeof parsed.title === 'string' &&
      typeof parsed.priceLabel === 'string' &&
      typeof parsed.activatedAt === 'string' &&
      typeof parsed.expiresAt === 'string'
    ) {
      cachedTariffParsed = parsed as StudentDemoTariff
      return cachedTariffParsed
    }
    cachedTariffParsed = null
    return null
  } catch {
    return null
  }
}

export function setStudentDemoTariff(
  userId: string,
  value: StudentDemoTariff | null,
): void {
  try {
    const key = tariffStorageKey(userId)
    if (value) {
      window.localStorage.setItem(key, JSON.stringify(value))
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Игнорируем переполнение или запрет localStorage
  }
  notifySubscriptionsUpdated()
}

export function useStudentDemoTariff(
  userId: string | undefined,
): StudentDemoTariff | null {
  return useSyncExternalStore(
    (onStoreChange) => {
      const handleUpdate = () => onStoreChange()
      window.addEventListener(SUBSCRIPTIONS_UPDATED_EVENT, handleUpdate)
      window.addEventListener('storage', handleUpdate)
      return () => {
        window.removeEventListener(SUBSCRIPTIONS_UPDATED_EVENT, handleUpdate)
        window.removeEventListener('storage', handleUpdate)
      }
    },
    () => (userId ? getStudentDemoTariff(userId) : null),
    () => null,
  )
}
