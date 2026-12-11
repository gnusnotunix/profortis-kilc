import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { resetPassword } from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'

export function PasswordResetPage() {
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const hash = window.location.hash
    if (hash.startsWith('#token=')) {
      const extracted = decodeURIComponent(hash.slice('#token='.length))
      setToken(extracted)
      // Сразу убираем токен из URL, чтобы он не оставался в истории браузера
      window.history.replaceState(null, '', '/password/reset')
    }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (!token.trim()) {
      setErrorMsg('Токен восстановления не найден. Запросите ссылку заново.')
      return
    }
    if (password.length < 8) {
      setErrorMsg('Пароль должен содержать минимум 8 символов.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg('Пароли не совпадают.')
      return
    }

    setIsSubmitting(true)
    try {
      await resetPassword({ token: token.trim(), password })
      setDone(true)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: '#f6f7f9',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          padding: 28,
          borderRadius: 16,
          backgroundColor: '#ffffff',
          border: '1px solid #e3e6ea',
          boxShadow: '0 8px 30px rgba(16, 20, 28, 0.05)',
        }}
      >
        <h1 style={{ fontSize: 22, marginBottom: 10 }}>Сброс пароля</h1>

        {done ? (
          <>
            <p style={{ color: '#166534', marginBottom: 18 }}>
              Пароль успешно обновлён. Теперь вы можете войти.
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <Link
                to="/Usergate?mode=login"
                className="welcome-btn-primary"
                style={{
                  padding: '10px 18px',
                  fontSize: 14,
                  textDecoration: 'none',
                }}
              >
                Вход для студентов
              </Link>
              <Link
                to="/ExpertGate"
                style={{
                  padding: '10px 18px',
                  fontSize: 14,
                  textDecoration: 'none',
                  border: '1px solid #d5d9e0',
                  borderRadius: 10,
                }}
              >
                Портал экспертов
              </Link>
            </div>
          </>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  backgroundColor: '#fef2f2',
                  color: '#991b1b',
                  fontSize: 13,
                }}
              >
                {errorMsg}
              </div>
            )}

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>
                Новый пароль (мин. 8 символов)
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  height: 42,
                  padding: '0 12px',
                  borderRadius: 8,
                  border: '1px solid #d5d9e0',
                }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>
                Повторите пароль
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                style={{
                  height: 42,
                  padding: '0 12px',
                  borderRadius: 8,
                  border: '1px solid #d5d9e0',
                }}
              />
            </label>

            <button
              type="submit"
              className="welcome-btn-primary"
              disabled={isSubmitting}
              style={{ height: 44, marginTop: 6 }}
            >
              {isSubmitting ? 'Сохраняем...' : 'Сохранить пароль'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
