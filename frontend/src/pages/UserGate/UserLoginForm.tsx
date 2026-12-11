import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useNavigate } from 'react-router'
import { getMe, IS_MOCK_API, login } from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import { ApiError, type TwoFactorChannel } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { UserConsents } from './UserConsents'
import { USER_GATE_COPY } from './userGateData'

interface UserLoginFormProps {
  initialIdentifier: string
  showPassword: boolean
  onToggleShowPassword: () => void
  onStepChange: (step: 1 | 2) => void
  onTriggerPulse: () => void
  onError: (msg: string | null) => void
  onInfo: (msg: string | null) => void
  onSuccessMood: () => void
  onOpenForgot: () => void
  onRequireVerify: (email: string, phone: string) => void
}

export function UserLoginForm({
  initialIdentifier,
  showPassword,
  onToggleShowPassword,
  onStepChange,
  onTriggerPulse,
  onError,
  onInfo,
  onSuccessMood,
  onOpenForgot,
  onRequireVerify,
}: UserLoginFormProps) {
  const navigate = useNavigate()
  const { setAuthenticatedUser } = useAuth()

  const [loginStep, setLoginStep] = useState<1 | 2>(1)
  const [identifier, setIdentifier] = useState(initialIdentifier)
  const [loginPassword, setLoginPassword] = useState('')
  const [twoFactorChannel, setTwoFactorChannel] =
    useState<TwoFactorChannel>('email')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [recordingAccepted, setRecordingAccepted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleLoginStep1 = async (e: FormEvent) => {
    e.preventDefault()
    onTriggerPulse()
    onError(null)
    onInfo(null)

    if (!policyAccepted) {
      onError('Необходимо принять политику организации.')
      return
    }

    setIsSubmitting(true)
    try {
      await login({
        identifier: identifier.trim(),
        password: loginPassword,
      })
      if (showPassword) onToggleShowPassword()
      setLoginStep(2)
      onStepChange(2)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'verification_required') {
        const trimmed = identifier.trim()
        onRequireVerify(
          trimmed.includes('@') ? trimmed.toLowerCase() : '',
          !trimmed.includes('@') ? trimmed : '',
        )
      }
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLoginStep2 = async (e: FormEvent) => {
    e.preventDefault()
    onTriggerPulse()
    onError(null)

    if (twoFactorCode.trim() !== '123456') {
      onError('Неверный код 2FA (в заглушке используйте 123456).')
      return
    }

    setIsSubmitting(true)
    try {
      const me = await getMe()
      onSuccessMood()
      setAuthenticatedUser(me)
      navigate(me.role === 'expert' ? '/expert' : '/student')
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loginStep === 2) {
    return (
      <form className="auth-gate__form" onSubmit={handleLoginStep2}>
        <h2 className="auth-gate__heading">{USER_GATE_COPY.twoFactor.title}</h2>
        <p className="auth-gate__subtext">
          {USER_GATE_COPY.twoFactor.subtitle}
        </p>

        <div className="auth-gate__chips">
          <button
            type="button"
            className={`auth-gate__chip ${twoFactorChannel === 'email' ? 'is-selected' : ''}`}
            onClick={() => {
              onTriggerPulse()
              setTwoFactorChannel('email')
            }}
          >
            {USER_GATE_COPY.twoFactor.channels.email}
          </button>
          <button
            type="button"
            className={`auth-gate__chip ${twoFactorChannel === 'phone' ? 'is-selected' : ''}`}
            onClick={() => {
              onTriggerPulse()
              setTwoFactorChannel('phone')
            }}
          >
            {USER_GATE_COPY.twoFactor.channels.phone}
          </button>
        </div>

        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.twoFactor.codeLabel}</span>
          <input
            type="text"
            required
            value={twoFactorCode}
            placeholder={USER_GATE_COPY.twoFactor.codePlaceholder}
            onChange={(e) => {
              onTriggerPulse()
              setTwoFactorCode(e.target.value)
            }}
          />
        </label>

        <button
          type="submit"
          className="auth-gate__submit"
          disabled={isSubmitting}
        >
          {USER_GATE_COPY.twoFactor.submit}
        </button>

        <button
          type="button"
          className="auth-gate__text-btn"
          onClick={() => {
            onTriggerPulse()
            setLoginStep(1)
            onStepChange(1)
            onError(null)
          }}
        >
          {USER_GATE_COPY.twoFactor.back}
        </button>
      </form>
    )
  }

  return (
    <form className="auth-gate__form" onSubmit={handleLoginStep1}>
      <label className="auth-gate__field">
        <span>{USER_GATE_COPY.login.identifierLabel}</span>
        <input
          type="text"
          required
          value={identifier}
          placeholder={USER_GATE_COPY.login.identifierPlaceholder}
          onChange={(e) => {
            onTriggerPulse()
            setIdentifier(e.target.value)
          }}
        />
      </label>

      <label className="auth-gate__field">
        <span>{USER_GATE_COPY.login.passwordLabel}</span>
        <div className="auth-gate__password-wrap">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            value={loginPassword}
            placeholder={USER_GATE_COPY.login.passwordPlaceholder}
            onChange={(e) => {
              onTriggerPulse()
              setLoginPassword(e.target.value)
            }}
          />
          <button
            type="button"
            className="auth-gate__eye-btn"
            aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={showPassword}
            onClick={() => {
              onTriggerPulse()
              onToggleShowPassword()
            }}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </label>

      <UserConsents
        policyAccepted={policyAccepted}
        recordingAccepted={recordingAccepted}
        onPolicyChange={setPolicyAccepted}
        onRecordingChange={setRecordingAccepted}
        onInteract={onTriggerPulse}
      />

      <button
        type="submit"
        className="auth-gate__submit"
        disabled={isSubmitting}
      >
        {USER_GATE_COPY.login.submit}
      </button>

      <div className="auth-gate__links-row">
        <button
          type="button"
          className="auth-gate__text-btn"
          onClick={onOpenForgot}
        >
          {USER_GATE_COPY.login.forgotLink}
        </button>
        {IS_MOCK_API && (
          <span className="auth-gate__demo-cred">
            {USER_GATE_COPY.login.demoCredentials}
          </span>
        )}
      </div>
    </form>
  )
}
