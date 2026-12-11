import { useEffect, useState, type FormEvent } from 'react'
import {
  forgotPassword,
  resendVerificationCode,
  resetPassword,
  verifyEmail,
} from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import { USER_GATE_COPY } from './userGateData'

interface UserVerifyFormProps {
  targetEmail: string
  initialResendTimer?: number
  onTriggerPulse: () => void
  onError: (msg: string | null) => void
  onInfo: (msg: string | null) => void
  onSuccessMood: () => void
  onVerified: () => void
  onBackToLogin: () => void
}

export function UserVerifyForm({
  targetEmail,
  initialResendTimer = 60,
  onTriggerPulse,
  onError,
  onInfo,
  onSuccessMood,
  onVerified,
  onBackToLogin,
}: UserVerifyFormProps) {
  const [verifyCode, setVerifyCode] = useState('')
  const [resendTimer, setResendTimer] = useState(initialResendTimer)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (resendTimer <= 0) return
    const timer = window.setTimeout(() => setResendTimer((t) => t - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendTimer])

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault()
    onTriggerPulse()
    onError(null)
    setIsSubmitting(true)
    try {
      await verifyEmail({
        email: targetEmail,
        code: verifyCode.trim(),
      })
      onSuccessMood()
      onVerified()
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    onTriggerPulse()
    if (resendTimer > 0) return
    try {
      await resendVerificationCode({ email: targetEmail })
      setResendTimer(60)
      onInfo('Код отправлен повторно.')
    } catch (err) {
      onError(formatApiError(err))
    }
  }

  return (
    <form className="auth-gate__form" onSubmit={handleVerifySubmit}>
      <h2 className="auth-gate__heading">{USER_GATE_COPY.verifyEmail.title}</h2>
      <p className="auth-gate__subtext">
        {USER_GATE_COPY.verifyEmail.subtitle}
      </p>

      <label className="auth-gate__field">
        <span>{USER_GATE_COPY.verifyEmail.codeLabel}</span>
        <input
          type="text"
          required
          value={verifyCode}
          placeholder={USER_GATE_COPY.verifyEmail.codePlaceholder}
          onChange={(e) => {
            onTriggerPulse()
            setVerifyCode(e.target.value)
          }}
        />
      </label>

      <button
        type="submit"
        className="auth-gate__submit"
        disabled={isSubmitting}
      >
        {USER_GATE_COPY.verifyEmail.submit}
      </button>

      <div className="auth-gate__links-row">
        <button
          type="button"
          className="auth-gate__text-btn"
          disabled={resendTimer > 0}
          onClick={handleResendCode}
        >
          {resendTimer > 0
            ? `${USER_GATE_COPY.verifyEmail.resend} (${resendTimer}с)`
            : USER_GATE_COPY.verifyEmail.resend}
        </button>
        <button
          type="button"
          className="auth-gate__text-btn"
          onClick={onBackToLogin}
        >
          {USER_GATE_COPY.verifyEmail.back}
        </button>
      </div>
    </form>
  )
}

interface UserForgotFormProps {
  onTriggerPulse: () => void
  onError: (msg: string | null) => void
  onInfo: (msg: string | null) => void
  onResetSuccess: () => void
  onBackToLogin: () => void
}

export function UserForgotForm({
  onTriggerPulse,
  onError,
  onInfo,
  onResetSuccess,
  onBackToLogin,
}: UserForgotFormProps) {
  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotSent, setForgotSent] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault()
    onTriggerPulse()
    onError(null)
    setIsSubmitting(true)
    try {
      if (!forgotSent) {
        await forgotPassword({ identifier: forgotIdentifier.trim() })
        setForgotSent(true)
        onInfo(USER_GATE_COPY.forgot.subtitle)
      } else {
        await resetPassword({
          identifier: forgotIdentifier.trim(),
          code: resetCode.trim(),
          new_password: newPassword,
        })
        onResetSuccess()
      }
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="auth-gate__form" onSubmit={handleForgotSubmit}>
      <h2 className="auth-gate__heading">{USER_GATE_COPY.forgot.title}</h2>

      {!forgotSent ? (
        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.forgot.identifierLabel}</span>
          <input
            type="text"
            required
            value={forgotIdentifier}
            onChange={(e) => {
              onTriggerPulse()
              setForgotIdentifier(e.target.value)
            }}
          />
        </label>
      ) : (
        <>
          <label className="auth-gate__field">
            <span>{USER_GATE_COPY.forgot.codeLabel}</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="123456"
              required
              value={resetCode}
              onChange={(e) => {
                onTriggerPulse()
                setResetCode(e.target.value)
              }}
            />
          </label>
          <label className="auth-gate__field">
            <span>{USER_GATE_COPY.forgot.newPasswordLabel}</span>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => {
                onTriggerPulse()
                setNewPassword(e.target.value)
              }}
            />
          </label>
        </>
      )}

      <button
        type="submit"
        className="auth-gate__submit"
        disabled={isSubmitting}
      >
        {forgotSent
          ? USER_GATE_COPY.forgot.resetSubmit
          : USER_GATE_COPY.forgot.sendCode}
      </button>

      <button
        type="button"
        className="auth-gate__text-btn"
        onClick={onBackToLogin}
      >
        {USER_GATE_COPY.forgot.back}
      </button>
    </form>
  )
}
