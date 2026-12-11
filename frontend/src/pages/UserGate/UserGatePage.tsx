import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  calculateAgeFromDob,
  forgotPassword,
  getMe,
  IS_MOCK_API,
  login,
  normalizeEmail,
  normalizePhone,
  registerStudent,
  resendVerificationCode,
  resetPassword,
  verifyEmail,
} from '../../api/auth'
import {
  ApiError,
  type ConsentInput,
  type EducationStage,
  type Locale,
  type TwoFactorChannel,
} from '../../api/types'
import { useAuth } from '../../context/AuthContext'
import { AnimatedCharacters, type CharacterState } from './AnimatedCharacters'
import { UserConsents } from './UserConsents'
import { UserRoad } from './UserRoad'
import {
  EDUCATION_STAGES,
  getApiErrorMessage,
  LOCALES,
  USER_GATE_COPY,
} from './userGateData'
import './UserGate.scss'

type GateScreen = 'main' | 'verify' | 'forgot'

export function UserGatePage() {
  const [searchParams] = useSearchParams()
  const defaultMode = searchParams.get('mode') === 'login' ? 'login' : 'register'
  const navigate = useNavigate()
  const { setAuthenticatedUser } = useAuth()

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode)
  const [screen, setScreen] = useState<GateScreen>('main')
  const [loginStep, setLoginStep] = useState<1 | 2>(1)
  const [registerStep, setRegisterStep] = useState<1 | 2>(1)

  const [keystrokeTick, setKeystrokeTick] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [focusedField, setFocusedField] = useState<'none' | 'text' | 'password'>(
    'none',
  )
  const [hasErrorMood, setHasErrorMood] = useState(false)
  const [isSuccessMood, setIsSuccessMood] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [recordingAccepted, setRecordingAccepted] = useState(false)

  const [identifier, setIdentifier] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [twoFactorChannel, setTwoFactorChannel] =
    useState<TwoFactorChannel>('email')
  const [twoFactorCode, setTwoFactorCode] = useState('')

  const [verifyTargetEmail, setVerifyTargetEmail] = useState('')
  const [verifyTargetPhone, setVerifyTargetPhone] = useState('')
  const [verifyCode, setVerifyCode] = useState('')
  const [resendTimer, setResendTimer] = useState(0)

  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotSent, setForgotSent] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const [fullName, setFullName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirmPassword, setRegConfirmPassword] = useState('')

  const [dateOfBirth, setDateOfBirth] = useState('')
  const [educationStage, setEducationStage] =
    useState<EducationStage>('school')
  const [gradeOrYear, setGradeOrYear] = useState('')
  const [locale, setLocale] = useState<Locale>('ru')
  const [guardianName, setGuardianName] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')

  useEffect(() => {
    setMode(defaultMode)
    setScreen('main')
    setLoginStep(1)
    setRegisterStep(1)
    setErrorMsg(null)
    setInfoMsg(null)
    setHasErrorMood(false)
  }, [defaultMode])

  useEffect(() => {
    if (resendTimer <= 0) return
    const timer = window.setTimeout(() => setResendTimer((t) => t - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendTimer])

  useEffect(() => {
    if (!hasErrorMood) return
    const timer = window.setTimeout(() => setHasErrorMood(false), 2500)
    return () => window.clearTimeout(timer)
  }, [hasErrorMood])

  const triggerPulse = () => {
    setKeystrokeTick((k) => k + 1)
    if (hasErrorMood) setHasErrorMood(false)
  }

  const characterState: CharacterState = showPassword
    ? 'passwordVisible'
    : hasErrorMood
      ? 'error'
      : isSuccessMood
        ? 'success'
        : focusedField === 'password'
          ? 'typingPassword'
          : focusedField === 'text'
            ? 'typingEmail'
            : 'tracking'

  const studentAge = calculateAgeFromDob(dateOfBirth)
  const isMinorStudent = studentAge !== null && studentAge < 18

  const roadSteps =
    mode === 'login' ? USER_GATE_COPY.road.login : USER_GATE_COPY.road.register
  const activeRoadStep: 1 | 2 = mode === 'login' ? loginStep : registerStep

  const buildConsents = (isMinor: boolean): ConsentInput[] => {
    const grantedBy = isMinor ? 'guardian' : 'self'
    const list: ConsentInput[] = [
      { type: 'terms', granted_by: grantedBy, text_version: 'v1' },
      { type: 'privacy', granted_by: grantedBy, text_version: 'v1' },
    ]
    if (recordingAccepted) {
      list.push({ type: 'recording', granted_by: grantedBy, text_version: 'v1' })
    }
    return list
  }

  const handleError = (err: unknown) => {
    setHasErrorMood(true)
    if (err instanceof ApiError) {
      setErrorMsg(getApiErrorMessage(err.code, err.message))
    } else {
      setErrorMsg('Произошла ошибка. Попробуйте ещё раз.')
    }
  }

  const handleLoginStep1 = async (e: FormEvent) => {
    e.preventDefault()
    triggerPulse()
    setErrorMsg(null)
    setInfoMsg(null)

    if (!policyAccepted) {
      setHasErrorMood(true)
      setErrorMsg('Необходимо принять политику организации.')
      return
    }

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
        setVerifyTargetEmail(
          identifier.includes('@') ? identifier.trim().toLowerCase() : '',
        )
        setVerifyTargetPhone(
          !identifier.includes('@') ? identifier.trim() : '',
        )
        setScreen('verify')
      }
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLoginStep2 = async (e: FormEvent) => {
    e.preventDefault()
    triggerPulse()
    setErrorMsg(null)

    if (twoFactorCode.trim() !== '123456') {
      setHasErrorMood(true)
      setErrorMsg('Неверный код 2FA (в заглушке используйте 123456).')
      return
    }

    setIsSubmitting(true)
    try {
      const me = await getMe()
      setIsSuccessMood(true)
      setAuthenticatedUser(me)
      navigate(me.role === 'expert' ? '/expert' : '/student')
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRegisterStep1 = (e: FormEvent) => {
    e.preventDefault()
    triggerPulse()
    setErrorMsg(null)

    if (!regEmail.trim() && !regPhone.trim()) {
      setHasErrorMood(true)
      setErrorMsg('Укажите email или телефон.')
      return
    }
    if (regPassword.length < 8) {
      setHasErrorMood(true)
      setErrorMsg('Пароль должен содержать минимум 8 символов.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      setHasErrorMood(true)
      setErrorMsg('Пароли не совпадают.')
      return
    }

    setShowPassword(false)
    setRegisterStep(2)
  }

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault()
    triggerPulse()
    setErrorMsg(null)

    if (!policyAccepted) {
      setHasErrorMood(true)
      setErrorMsg('Необходимо принять политику организации.')
      return
    }

    const timezone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Almaty'
    const email = normalizeEmail(regEmail)
    const phone = normalizePhone(regPhone)

    setIsSubmitting(true)
    try {
      await registerStudent({
        full_name: fullName.trim(),
        display_name: displayName.trim(),
        email,
        phone,
        password: regPassword,
        date_of_birth: dateOfBirth,
        education_stage: educationStage,
        grade_or_year: gradeOrYear.trim(),
        timezone,
        locale,
        consents: buildConsents(isMinorStudent),
        guardian: isMinorStudent
          ? {
              name: guardianName.trim(),
              phone: guardianPhone.trim(),
              email: guardianEmail.trim().toLowerCase(),
            }
          : undefined,
      })

      if (!email) {
        setMode('login')
        setLoginStep(1)
        setIdentifier(phone || '')
        setInfoMsg('Аккаунт создан. Теперь войдите в аккаунт.')
        return
      }
      setVerifyTargetEmail(email)
      setVerifyTargetPhone('')
      setResendTimer(60)
      setScreen('verify')
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault()
    triggerPulse()
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      await verifyEmail({
        email: verifyTargetEmail || undefined,
        phone: verifyTargetPhone || undefined,
        code: verifyCode.trim(),
      })
      setIsSuccessMood(true)
      setScreen('main')
      setMode('login')
      setLoginStep(1)
      setIdentifier(verifyTargetEmail || verifyTargetPhone)
      setInfoMsg('Email подтверждён. Теперь войдите в аккаунт.')
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    triggerPulse()
    if (resendTimer > 0) return
    try {
      await resendVerificationCode({
        email: verifyTargetEmail || undefined,
        phone: verifyTargetPhone || undefined,
      })
      setResendTimer(60)
      setInfoMsg('Код отправлен повторно.')
    } catch (err) {
      handleError(err)
    }
  }

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault()
    triggerPulse()
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      if (!forgotSent) {
        await forgotPassword({ identifier: forgotIdentifier.trim() })
        setForgotSent(true)
        setInfoMsg(USER_GATE_COPY.forgot.subtitle)
      } else {
        await resetPassword({
          identifier: forgotIdentifier.trim(),
          code: resetCode.trim(),
          new_password: newPassword,
        })
        setScreen('main')
        setMode('login')
        setForgotSent(false)
        setInfoMsg(USER_GATE_COPY.forgot.successMessage)
      }
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-gate">
      <section className="auth-gate__stage">
        <div className="auth-gate__stage-top">
          <Link to="/welcome" className="auth-gate__brand">
            {USER_GATE_COPY.brand}
          </Link>

          <Link to="/ExpertGate" className="auth-gate__role-link">
            {USER_GATE_COPY.roleSwitch.toExpert}
          </Link>
        </div>

        <AnimatedCharacters
          state={characterState}
          keystrokeTick={keystrokeTick}
        />
      </section>

      <section className="auth-gate__panel">
        <div
          className="auth-gate__card"
          onFocusCapture={(e) => {
            const target = e.target
            if (
              target instanceof HTMLInputElement ||
              target instanceof HTMLTextAreaElement ||
              target instanceof HTMLSelectElement
            ) {
              setFocusedField(
                target instanceof HTMLInputElement && target.type === 'password'
                  ? 'password'
                  : 'text',
              )
            }
          }}
          onBlurCapture={(e) => {
            const next = e.relatedTarget
            if (
              !(
                next instanceof HTMLInputElement ||
                next instanceof HTMLTextAreaElement ||
                next instanceof HTMLSelectElement
              )
            ) {
              setFocusedField('none')
            }
          }}
        >
          {screen === 'main' && (
            <>
              <div className="auth-gate__tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  className={`auth-gate__tab ${mode === 'login' ? 'is-active' : ''}`}
                  onClick={() => {
                    triggerPulse()
                    setMode('login')
                    setLoginStep(1)
                    setErrorMsg(null)
                    setShowPassword(false)
                  }}
                >
                  {USER_GATE_COPY.tabs.login}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  className={`auth-gate__tab ${mode === 'register' ? 'is-active' : ''}`}
                  onClick={() => {
                    triggerPulse()
                    setMode('register')
                    setRegisterStep(1)
                    setErrorMsg(null)
                    setShowPassword(false)
                  }}
                >
                  {USER_GATE_COPY.tabs.register}
                </button>
              </div>

              <UserRoad steps={roadSteps} activeStep={activeRoadStep} />
            </>
          )}

          {IS_MOCK_API && (
            <div className="auth-gate__mock-note">
              {USER_GATE_COPY.mockHint}
            </div>
          )}

          {errorMsg && (
            <div
              className="auth-gate__alert auth-gate__alert--error"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="auth-gate__alert auth-gate__alert--info">
              {infoMsg}
            </div>
          )}

          {screen === 'verify' && (
            <form className="auth-gate__form" onSubmit={handleVerifySubmit}>
              <h2 className="auth-gate__heading">
                {USER_GATE_COPY.verifyEmail.title}
              </h2>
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
                    triggerPulse()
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
                  onClick={() => {
                    triggerPulse()
                    setScreen('main')
                    setMode('login')
                  }}
                >
                  {USER_GATE_COPY.verifyEmail.back}
                </button>
              </div>
            </form>
          )}

          {screen === 'forgot' && (
            <form className="auth-gate__form" onSubmit={handleForgotSubmit}>
              <h2 className="auth-gate__heading">
                {USER_GATE_COPY.forgot.title}
              </h2>

              {!forgotSent ? (
                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.forgot.identifierLabel}</span>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={(e) => {
                      triggerPulse()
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
                      required
                      value={resetCode}
                      onChange={(e) => {
                        triggerPulse()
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
                        triggerPulse()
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
                onClick={() => {
                  triggerPulse()
                  setScreen('main')
                  setForgotSent(false)
                }}
              >
                {USER_GATE_COPY.forgot.back}
              </button>
            </form>
          )}

          {screen === 'main' && mode === 'login' && loginStep === 1 && (
            <form className="auth-gate__form" onSubmit={handleLoginStep1}>
              <label className="auth-gate__field">
                <span>{USER_GATE_COPY.login.identifierLabel}</span>
                <input
                  type="text"
                  required
                  value={identifier}
                  placeholder={USER_GATE_COPY.login.identifierPlaceholder}
                  onChange={(e) => {
                    triggerPulse()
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
                      triggerPulse()
                      setLoginPassword(e.target.value)
                    }}
                  />
                  <button
                    type="button"
                    className="auth-gate__eye-btn"
                    aria-label={
                      showPassword ? 'Скрыть пароль' : 'Показать пароль'
                    }
                    aria-pressed={showPassword}
                    onClick={() => {
                      triggerPulse()
                      setShowPassword((prev) => !prev)
                    }}
                  >
                    {showPassword ? '🙈' : '👁'}
                  </button>
                </div>
              </label>

              <UserConsents
                policyAccepted={policyAccepted}
                recordingAccepted={recordingAccepted}
                onPolicyChange={setPolicyAccepted}
                onRecordingChange={setRecordingAccepted}
                onInteract={triggerPulse}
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
                  onClick={() => {
                    triggerPulse()
                    setScreen('forgot')
                    setErrorMsg(null)
                  }}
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
          )}

          {screen === 'main' && mode === 'login' && loginStep === 2 && (
            <form className="auth-gate__form" onSubmit={handleLoginStep2}>
              <h2 className="auth-gate__heading">
                {USER_GATE_COPY.twoFactor.title}
              </h2>
              <p className="auth-gate__subtext">
                {USER_GATE_COPY.twoFactor.subtitle}
              </p>

              <div className="auth-gate__chips">
                <button
                  type="button"
                  className={`auth-gate__chip ${twoFactorChannel === 'email' ? 'is-selected' : ''}`}
                  onClick={() => {
                    triggerPulse()
                    setTwoFactorChannel('email')
                  }}
                >
                  {USER_GATE_COPY.twoFactor.channels.email}
                </button>
                <button
                  type="button"
                  className={`auth-gate__chip ${twoFactorChannel === 'phone' ? 'is-selected' : ''}`}
                  onClick={() => {
                    triggerPulse()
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
                    triggerPulse()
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
                  triggerPulse()
                  setLoginStep(1)
                }}
              >
                {USER_GATE_COPY.twoFactor.back}
              </button>
            </form>
          )}

          {screen === 'main' && mode === 'register' && registerStep === 1 && (
            <form className="auth-gate__form" onSubmit={handleRegisterStep1}>
              <label className="auth-gate__field">
                <span>{USER_GATE_COPY.registerStep1.fullNameLabel}</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  placeholder={USER_GATE_COPY.registerStep1.fullNamePlaceholder}
                  onChange={(e) => {
                    triggerPulse()
                    setFullName(e.target.value)
                  }}
                />
              </label>

              <label className="auth-gate__field">
                <span>{USER_GATE_COPY.registerStep1.displayNameLabel}</span>
                <input
                  type="text"
                  required
                  value={displayName}
                  placeholder={
                    USER_GATE_COPY.registerStep1.displayNamePlaceholder
                  }
                  onChange={(e) => {
                    triggerPulse()
                    setDisplayName(e.target.value)
                  }}
                />
              </label>

              <div className="auth-gate__row-2">
                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.registerStep1.emailLabel}</span>
                  <input
                    type="email"
                    value={regEmail}
                    placeholder={USER_GATE_COPY.registerStep1.emailPlaceholder}
                    onChange={(e) => {
                      triggerPulse()
                      setRegEmail(e.target.value)
                    }}
                  />
                </label>

                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.registerStep1.phoneLabel}</span>
                  <input
                    type="tel"
                    value={regPhone}
                    placeholder={USER_GATE_COPY.registerStep1.phonePlaceholder}
                    onChange={(e) => {
                      triggerPulse()
                      setRegPhone(e.target.value)
                    }}
                  />
                </label>
              </div>

              <label className="auth-gate__field">
                <span>{USER_GATE_COPY.registerStep1.passwordLabel}</span>
                <div className="auth-gate__password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={regPassword}
                    placeholder={
                      USER_GATE_COPY.registerStep1.passwordPlaceholder
                    }
                    onChange={(e) => {
                      triggerPulse()
                      setRegPassword(e.target.value)
                    }}
                  />
                  <button
                    type="button"
                    className="auth-gate__eye-btn"
                    aria-label={
                      showPassword ? 'Скрыть пароль' : 'Показать пароль'
                    }
                    aria-pressed={showPassword}
                    onClick={() => {
                      triggerPulse()
                      setShowPassword((prev) => !prev)
                    }}
                  >
                    {showPassword ? '🙈' : '👁'}
                  </button>
                </div>
              </label>

              <label className="auth-gate__field">
                <span>{USER_GATE_COPY.registerStep1.confirmPasswordLabel}</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={regConfirmPassword}
                  onChange={(e) => {
                    triggerPulse()
                    setRegConfirmPassword(e.target.value)
                  }}
                />
              </label>

              <button type="submit" className="auth-gate__submit">
                {USER_GATE_COPY.registerStep1.nextBtn}
              </button>
            </form>
          )}

          {screen === 'main' && mode === 'register' && registerStep === 2 && (
            <form className="auth-gate__form" onSubmit={handleRegisterSubmit}>
              <div className="auth-gate__row-2">
                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.registerStep2.dobLabel}</span>
                  <input
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => {
                      triggerPulse()
                      setDateOfBirth(e.target.value)
                    }}
                  />
                </label>

                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.registerStep2.stageLabel}</span>
                  <select
                    value={educationStage}
                    onChange={(e) => {
                      triggerPulse()
                      setEducationStage(e.target.value as EducationStage)
                    }}
                  >
                    {EDUCATION_STAGES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="auth-gate__row-2">
                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.registerStep2.gradeLabel}</span>
                  <input
                    type="text"
                    required
                    value={gradeOrYear}
                    placeholder={USER_GATE_COPY.registerStep2.gradePlaceholder}
                    onChange={(e) => {
                      triggerPulse()
                      setGradeOrYear(e.target.value)
                    }}
                  />
                </label>

                <label className="auth-gate__field">
                  <span>{USER_GATE_COPY.registerStep2.localeLabel}</span>
                  <select
                    value={locale}
                    onChange={(e) => {
                      triggerPulse()
                      setLocale(e.target.value as Locale)
                    }}
                  >
                    {LOCALES.map((loc) => (
                      <option key={loc.value} value={loc.value}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {dateOfBirth && (
                <div
                  className={`auth-gate__age-badge ${
                    isMinorStudent ? 'is-minor' : 'is-adult'
                  }`}
                >
                  {isMinorStudent
                    ? USER_GATE_COPY.registerStep2.guardianBadge
                    : USER_GATE_COPY.registerStep2.selfBadge}
                </div>
              )}

              {isMinorStudent && (
                <div className="auth-gate__guardian">
                  <div className="auth-gate__guardian-title">
                    {USER_GATE_COPY.registerStep2.guardianTitle}
                  </div>
                  <label className="auth-gate__field">
                    <span>{USER_GATE_COPY.registerStep2.guardianName}</span>
                    <input
                      type="text"
                      required
                      value={guardianName}
                      onChange={(e) => {
                        triggerPulse()
                        setGuardianName(e.target.value)
                      }}
                    />
                  </label>
                  <div className="auth-gate__row-2">
                    <label className="auth-gate__field">
                      <span>{USER_GATE_COPY.registerStep2.guardianPhone}</span>
                      <input
                        type="tel"
                        required
                        value={guardianPhone}
                        onChange={(e) => {
                          triggerPulse()
                          setGuardianPhone(e.target.value)
                        }}
                      />
                    </label>
                    <label className="auth-gate__field">
                      <span>{USER_GATE_COPY.registerStep2.guardianEmail}</span>
                      <input
                        type="email"
                        required
                        value={guardianEmail}
                        onChange={(e) => {
                          triggerPulse()
                          setGuardianEmail(e.target.value)
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              <UserConsents
                policyAccepted={policyAccepted}
                recordingAccepted={recordingAccepted}
                onPolicyChange={setPolicyAccepted}
                onRecordingChange={setRecordingAccepted}
                onInteract={triggerPulse}
              />

              <div className="auth-gate__actions-row">
                <button
                  type="button"
                  className="auth-gate__back-btn"
                  onClick={() => {
                    triggerPulse()
                    setRegisterStep(1)
                  }}
                >
                  {USER_GATE_COPY.registerStep2.backBtn}
                </button>
                <button
                  type="submit"
                  className="auth-gate__submit"
                  disabled={isSubmitting}
                >
                  {USER_GATE_COPY.registerStep2.submit}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
