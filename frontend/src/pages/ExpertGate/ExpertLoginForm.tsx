import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useNavigate } from 'react-router'
import { getMe, IS_MOCK_API, login, logout } from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import { ApiError, type TwoFactorChannel } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { EXPERT_GATE_COPY } from './expertGateData'

interface ExpertLoginFormProps {
  initialIdentifier: string
  onError: (msg: string | null) => void
  onInfo: (msg: string | null) => void
  onOpenForgot: () => void
  onRequireVerify: (email: string) => void
}

export function ExpertLoginForm({
  initialIdentifier,
  onError,
  onInfo,
  onOpenForgot,
  onRequireVerify,
}: ExpertLoginFormProps) {
  const navigate = useNavigate()
  const { setAuthenticatedUser } = useAuth()

  const [loginStep, setLoginStep] = useState<1 | 2>(1)
  const [identifier, setIdentifier] = useState(initialIdentifier)
  const [loginPassword, setLoginPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [twoFactorChannel, setTwoFactorChannel] =
    useState<TwoFactorChannel>('email')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleLoginStep1 = async (e: FormEvent) => {
    e.preventDefault()
    onError(null)
    onInfo(null)
    setIsSubmitting(true)
    try {
      await login({
        identifier: identifier.trim(),
        password: loginPassword,
      })
      setShowPassword(false)
      setLoginStep(2)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'verification_required') {
        onRequireVerify(
          identifier.includes('@') ? identifier.trim().toLowerCase() : '',
        )
      }
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLoginStep2 = async (e: FormEvent) => {
    e.preventDefault()
    onError(null)

    if (twoFactorCode.trim() !== '123456') {
      onError('Неверный код 2FA (в заглушке используйте 123456).')
      return
    }

    setIsSubmitting(true)
    try {
      const me = await getMe()
      if (me.role !== 'expert') {
        await logout()
        setLoginStep(1)
        onError(EXPERT_GATE_COPY.login.wrongRoleError)
        return
      }
      setAuthenticatedUser(me)
      navigate('/expert')
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loginStep === 2) {
    return (
      <form className="expert-gate__form" onSubmit={handleLoginStep2}>
        <h2 className="expert-gate__heading">
          {EXPERT_GATE_COPY.twoFactor.title}
        </h2>
        <p className="expert-gate__subtext">
          {EXPERT_GATE_COPY.twoFactor.subtitle}
        </p>

        <div className="expert-gate__chips">
          <button
            type="button"
            className={`expert-gate__chip ${twoFactorChannel === 'email' ? 'is-selected' : ''}`}
            onClick={() => setTwoFactorChannel('email')}
          >
            {EXPERT_GATE_COPY.twoFactor.channels.email}
          </button>
          <button
            type="button"
            className={`expert-gate__chip ${twoFactorChannel === 'phone' ? 'is-selected' : ''}`}
            onClick={() => setTwoFactorChannel('phone')}
          >
            {EXPERT_GATE_COPY.twoFactor.channels.phone}
          </button>
        </div>

        <label className="expert-gate__field">
          <span>{EXPERT_GATE_COPY.twoFactor.codeLabel}</span>
          <input
            type="text"
            required
            autoComplete="one-time-code"
            value={twoFactorCode}
            placeholder={EXPERT_GATE_COPY.twoFactor.codePlaceholder}
            onChange={(e) => setTwoFactorCode(e.target.value)}
          />
        </label>

        <button
          type="submit"
          className="expert-gate__submit"
          disabled={isSubmitting}
        >
          {EXPERT_GATE_COPY.twoFactor.submit}
        </button>

        <button
          type="button"
          className="expert-gate__text-btn"
          onClick={() => {
            setLoginStep(1)
            onError(null)
          }}
        >
          {EXPERT_GATE_COPY.twoFactor.back}
        </button>
      </form>
    )
  }

  return (
    <form className="expert-gate__form" onSubmit={handleLoginStep1}>
      <h2 className="expert-gate__heading">{EXPERT_GATE_COPY.login.title}</h2>

      <label className="expert-gate__field">
        <span>{EXPERT_GATE_COPY.login.identifierLabel}</span>
        <input
          type="text"
          required
          autoComplete="username"
          value={identifier}
          placeholder={EXPERT_GATE_COPY.login.identifierPlaceholder}
          onChange={(e) => setIdentifier(e.target.value)}
        />
      </label>

      <label className="expert-gate__field">
        <span>{EXPERT_GATE_COPY.login.passwordLabel}</span>
        <div className="expert-gate__password-wrap">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={loginPassword}
            placeholder={EXPERT_GATE_COPY.login.passwordPlaceholder}
            onChange={(e) => setLoginPassword(e.target.value)}
          />
          <button
            type="button"
            className="expert-gate__eye-btn"
            aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </label>

      <button
        type="submit"
        className="expert-gate__submit"
        disabled={isSubmitting}
      >
        {EXPERT_GATE_COPY.login.submit}
      </button>

      <div className="expert-gate__links-row">
        <button
          type="button"
          className="expert-gate__text-btn"
          onClick={onOpenForgot}
        >
          {EXPERT_GATE_COPY.login.forgotLink}
        </button>
        {IS_MOCK_API && (
          <span className="expert-gate__demo-cred">
            {EXPERT_GATE_COPY.login.demoCredentials}
          </span>
        )}
      </div>
    </form>
  )
}
