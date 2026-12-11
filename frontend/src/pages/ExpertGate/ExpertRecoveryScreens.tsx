import { useEffect, useState, type FormEvent } from 'react'
import {
  forgotPassword,
  resendVerificationCode,
  resetPassword,
  verifyEmail,
} from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import { EXPERT_GATE_COPY, isStrongExpertPassword } from './expertGateData'

interface ExpertVerifyFormProps {
  targetEmail: string
  initialResendTimer?: number
  onError: (msg: string | null) => void
  onInfo: (msg: string | null) => void
  onVerified: () => void
  onBackToLogin: () => void
}

export function ExpertVerifyForm({
  targetEmail,
  initialResendTimer = 60,
  onError,
  onInfo,
  onVerified,
  onBackToLogin,
}: ExpertVerifyFormProps) {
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
    onError(null)
    setIsSubmitting(true)
    try {
      await verifyEmail({
        email: targetEmail,
        code: verifyCode.trim(),
      })
      onVerified()
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendCode = async () => {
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
    <form className="expert-gate__form" onSubmit={handleVerifySubmit}>
      <h2 className="expert-gate__heading">
        {EXPERT_GATE_COPY.verifyEmail.title}
      </h2>
      <p className="expert-gate__subtext">
        {EXPERT_GATE_COPY.verifyEmail.subtitle}
      </p>

      <label className="expert-gate__field">
        <span>{EXPERT_GATE_COPY.verifyEmail.codeLabel}</span>
        <input
          type="text"
          required
          autoComplete="one-time-code"
          value={verifyCode}
          placeholder={EXPERT_GATE_COPY.verifyEmail.codePlaceholder}
          onChange={(e) => setVerifyCode(e.target.value)}
        />
      </label>

      <button
        type="submit"
        className="expert-gate__submit"
        disabled={isSubmitting}
      >
        {EXPERT_GATE_COPY.verifyEmail.submit}
      </button>

      <div className="expert-gate__links-row">
        <button
          type="button"
          className="expert-gate__text-btn"
          disabled={resendTimer > 0}
          onClick={handleResendCode}
        >
          {resendTimer > 0
            ? `${EXPERT_GATE_COPY.verifyEmail.resend} (${resendTimer}с)`
            : EXPERT_GATE_COPY.verifyEmail.resend}
        </button>
        <button
          type="button"
          className="expert-gate__text-btn"
          onClick={onBackToLogin}
        >
          {EXPERT_GATE_COPY.verifyEmail.back}
        </button>
      </div>
    </form>
  )
}

interface ExpertForgotFormProps {
  onError: (msg: string | null) => void
  onInfo: (msg: string | null) => void
  onResetSuccess: () => void
  onBackToLogin: () => void
}

export function ExpertForgotForm({
  onError,
  onInfo,
  onResetSuccess,
  onBackToLogin,
}: ExpertForgotFormProps) {
  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotSent, setForgotSent] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault()
    onError(null)
    setIsSubmitting(true)
    try {
      if (!forgotSent) {
        await forgotPassword({ identifier: forgotIdentifier.trim() })
        setForgotSent(true)
        onInfo(EXPERT_GATE_COPY.forgot.subtitle)
      } else {
        if (!isStrongExpertPassword(newPassword)) {
          onError('Новый пароль должен соответствовать требованиям.')
          setIsSubmitting(false)
          return
        }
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
    <form className="expert-gate__form" onSubmit={handleForgotSubmit}>
      <h2 className="expert-gate__heading">{EXPERT_GATE_COPY.forgot.title}</h2>

      {!forgotSent ? (
        <label className="expert-gate__field">
          <span>{EXPERT_GATE_COPY.forgot.identifierLabel}</span>
          <input
            type="text"
            required
            value={forgotIdentifier}
            onChange={(e) => setForgotIdentifier(e.target.value)}
          />
        </label>
      ) : (
        <>
          <label className="expert-gate__field">
            <span>{EXPERT_GATE_COPY.forgot.codeLabel}</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="123456"
              required
              value={resetCode}
              onChange={(e) => setResetCode(e.target.value)}
            />
          </label>
          <label className="expert-gate__field">
            <span>{EXPERT_GATE_COPY.forgot.newPasswordLabel}</span>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
        </>
      )}

      <button
        type="submit"
        className="expert-gate__submit"
        disabled={isSubmitting}
      >
        {forgotSent
          ? EXPERT_GATE_COPY.forgot.resetSubmit
          : EXPERT_GATE_COPY.forgot.sendCode}
      </button>

      <button
        type="button"
        className="expert-gate__text-btn"
        onClick={onBackToLogin}
      >
        {EXPERT_GATE_COPY.forgot.back}
      </button>
    </form>
  )
}
