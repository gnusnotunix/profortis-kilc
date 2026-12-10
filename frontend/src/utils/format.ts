// ============================================================================
// ФОРМАТИРОВАНИЕ ДАТ, ВРЕМЕНИ И ДЕНЕГ (строго без расчётов слотов/цен на клиенте)
// ============================================================================

export function formatDateTimeInTz(
  isoUtc: string,
  timeZone: string,
  locale = 'ru-RU',
): string {
  const date = new Date(isoUtc)
  if (Number.isNaN(date.getTime())) return isoUtc
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDateKeyInTz(isoUtc: string, timeZone: string): string {
  const date = new Date(isoUtc)
  if (Number.isNaN(date.getTime())) return isoUtc
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function formatDateHeadingInTz(
  isoUtc: string,
  timeZone: string,
  locale = 'ru-RU',
): string {
  const date = new Date(isoUtc)
  if (Number.isNaN(date.getTime())) return isoUtc
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  }).format(date)
}

export function formatTimeInTz(
  isoUtc: string,
  timeZone: string,
  locale = 'ru-RU',
): string {
  const date = new Date(isoUtc)
  if (Number.isNaN(date.getTime())) return isoUtc
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatMoneyMinor(
  amountMinor: number,
  currency: string,
): string {
  const major = Math.round(amountMinor / 100)
  const formatted = new Intl.NumberFormat('ru-RU').format(major)
  return currency === 'KZT' ? `${formatted} ₸` : `${formatted} ${currency}`
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
