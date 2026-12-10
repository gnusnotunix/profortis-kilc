// ============================================================================
// ХРАНЕНИЕ ACCESS-ТОКЕНА ТОЛЬКО В ПАМЯТИ (по требованию API-SCHEMAS.md)
// Никогда не используем localStorage / sessionStorage для токенов.
// ============================================================================

let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function clearAccessToken(): void {
  accessToken = null
}
