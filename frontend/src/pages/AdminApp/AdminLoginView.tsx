import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Shield } from 'lucide-react'
import { adminLogin } from '../../api/admin'
import { formatApiError } from '../../api/errorMessages'

interface AdminLoginViewProps {
  onSuccess: () => void
}

export function AdminLoginView({ onSuccess }: AdminLoginViewProps) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      await adminLogin(username.trim(), password)
      setPassword('')
      onSuccess()
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="admin-login">
      <div className="admin-login__card">
        <div className="admin-login__head">
          <div className="admin-login__icon">
            <Shield size={22} />
          </div>
          <div>
            <h1>Панель администратора</h1>
            <p>Вход по учётной записи администратора из .env</p>
          </div>
        </div>

        {errorMsg && (
          <div className="admin-alert admin-alert--error" role="alert">
            {errorMsg}
          </div>
        )}

        <form className="admin-form" onSubmit={handleSubmit}>
          <label className="admin-field">
            <span>Логин</span>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>

          <label className="admin-field">
            <span>Пароль администратора</span>
            <div className="admin-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                placeholder="32+ символов из ADMIN_USER_PASSWORD"
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="admin-eye-btn"
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            className="admin-btn admin-btn--primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Проверяем...' : 'Войти в /admin'}
          </button>
        </form>
      </div>
    </div>
  )
}
