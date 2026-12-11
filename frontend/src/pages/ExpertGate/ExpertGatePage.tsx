import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  forgotPassword,
  getMe,
  getProfessions,
  IS_MOCK_API,
  login,
  logout,
  normalizeEmail,
  normalizePhone,
  registerExpert,
  resendVerificationCode,
  resetPassword,
  verifyEmail,
} from '../../api/auth'
import {
  ApiError,
  type Locale,
  type ProfessionItem,
  type TwoFactorChannel,
} from '../../api/types'
import { useAuth } from '../../context/AuthContext'
import {
  evaluateExpertPassword,
  EXPERT_CONSENT_ITEMS,
  EXPERT_GATE_COPY,
  EXPERT_LOCALES,
  getApiErrorMessage,
  isStrongExpertPassword,
  isValidHttpsUrl,
} from './expertGateData'
import './ExpertGate.scss'

type ExpertScreen = 'main' | 'verify' | 'forgot' | 'submitted'

export function ExpertGatePage() {
  const [searchParams] = useSearchParams()
  const defaultMode =
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  const navigate = useNavigate()
  const { setAuthenticatedUser } = useAuth()

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode)
  const [screen, setScreen] = useState<ExpertScreen>('main')
  const [loginStep, setLoginStep] = useState<1 | 2>(1)
  const [registerStep, setRegisterStep] = useState<1 | 2 | 3>(1)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  // Вход + 2FA
  const [identifier, setIdentifier] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [twoFactorChannel, setTwoFactorChannel] =
    useState<TwoFactorChannel>('email')
  const [twoFactorCode, setTwoFactorCode] = useState('')

  // Верификация
  const [verifyEmailAddr, setVerifyEmailAddr] = useState('')
  const [verifyCode, setVerifyCode] = useState('')
  const [resendTimer, setResendTimer] = useState(0)

  // Сброс пароля
  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotSent, setForgotSent] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')

  // Шаг 1: Учётные данные
  const [fullName, setFullName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirmPassword, setRegConfirmPassword] = useState('')

  // Шаг 2: Квалификация
  const [headline, setHeadline] = useState('')
  const [yearsExperience, setYearsExperience] = useState('3')
  const [education, setEducation] = useState('')
  const [description, setDescription] = useState('')
  const [expertLanguages, setExpertLanguages] = useState<Locale[]>(['ru'])
  const [professions, setProfessions] = useState<ProfessionItem[]>([])
  const [selectedProfessionIds, setSelectedProfessionIds] = useState<string[]>(
    [],
  )
  const [photoUrl, setPhotoUrl] = useState('')
  const [locale, setLocale] = useState<Locale>('ru')
  const detectedTimezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Almaty'

  // Шаг 3: Согласия и модалка
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [minorSafetyAccepted, setMinorSafetyAccepted] = useState(false)
  const [openConsentKey, setOpenConsentKey] = useState<
    'policy' | 'minorSafety' | null
  >(null)

  useEffect(() => {
    setMode(defaultMode)
    setScreen('main')
    setLoginStep(1)
    setRegisterStep(1)
    setErrorMsg(null)
    setInfoMsg(null)
  }, [defaultMode])

  useEffect(() => {
    void getProfessions()
      .then((items) => setProfessions(items))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (resendTimer <= 0) return
    const timer = window.setTimeout(() => setResendTimer((t) => t - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendTimer])

  const passwordRules = evaluateExpertPassword(regPassword)

  const handleError = (err: unknown) => {
    if (err instanceof ApiError) {
      setErrorMsg(getApiErrorMessage(err.code, err.message))
    } else {
      setErrorMsg('Произошла ошибка. Попробуйте ещё раз.')
    }
  }

  const handleLoginStep1 = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)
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
        setVerifyEmailAddr(
          identifier.includes('@') ? identifier.trim().toLowerCase() : '',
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
    setErrorMsg(null)

    if (twoFactorCode.trim() !== '123456') {
      setErrorMsg('Неверный код 2FA (в заглушке используйте 123456).')
      return
    }

    setIsSubmitting(true)
    try {
      const me = await getMe()
      if (me.role !== 'expert') {
        await logout()
        setLoginStep(1)
        setErrorMsg(EXPERT_GATE_COPY.login.wrongRoleError)
        return
      }
      setAuthenticatedUser(me)
      navigate('/expert')
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRegisterStep1 = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const words = fullName.trim().split(/\s+/).filter(Boolean)
    if (words.length < 2) {
      setErrorMsg('Укажите полные ФИО (минимум 2 слова).')
      return
    }
    if (displayName.trim().length < 2) {
      setErrorMsg('Публичное имя должно содержать минимум 2 символа.')
      return
    }
    const email = normalizeEmail(regEmail)
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Укажите корректный email для верификации.')
      return
    }
    if (regPhone.trim() && !/^\+?\d{10,15}$/.test(normalizePhone(regPhone) || '')) {
      setErrorMsg('Укажите телефон в формате E.164 (например +77001234567).')
      return
    }
    if (!isStrongExpertPassword(regPassword)) {
      setErrorMsg('Пароль не соответствует требованиям безопасности.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Пароли не совпадают.')
      return
    }

    setShowPassword(false)
    setRegisterStep(2)
  }

  const handleRegisterStep2 = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (headline.trim().length < 10) {
      setErrorMsg('Краткая специализация должна содержать минимум 10 символов.')
      return
    }
    const exp = Number(yearsExperience)
    if (!Number.isInteger(exp) || exp < 1 || exp > 60) {
      setErrorMsg('Укажите опыт работы от 1 до 60 лет.')
      return
    }
    if (education.trim().length < 10) {
      setErrorMsg('Укажите образование и сертификации (минимум 10 символов).')
      return
    }
    if (description.trim().length < 40) {
      setErrorMsg('Описание опыта должно содержать минимум 40 символов.')
      return
    }
    if (selectedProfessionIds.length === 0) {
      setErrorMsg('Выберите хотя бы одну профессию.')
      return
    }
    if (!isValidHttpsUrl(photoUrl)) {
      setErrorMsg('Ссылка на фото должна начинаться с https://')
      return
    }

    setRegisterStep(3)
  }

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!policyAccepted || !minorSafetyAccepted) {
      setErrorMsg('Необходимо принять оба обязательных регламента.')
      return
    }

    const email = normalizeEmail(regEmail)
    const phone = normalizePhone(regPhone)

    setIsSubmitting(true)
    try {
      await registerExpert({
        full_name: fullName.trim(),
        display_name: displayName.trim(),
        email,
        phone,
        password: regPassword,
        headline: headline.trim(),
        description: description.trim(),
        education: education.trim(),
        years_experience: Number(yearsExperience) || 1,
        languages: expertLanguages,
        profession_ids: selectedProfessionIds,
        photo_url: photoUrl.trim() || undefined,
        timezone: detectedTimezone,
        locale,
        consents: [
          { type: 'terms', granted_by: 'self', text_version: 'v1' },
          { type: 'privacy', granted_by: 'self', text_version: 'v1' },
        ],
      })

      if (!email) {
        setMode('login')
        setLoginStep(1)
        setIdentifier(phone || '')
        setInfoMsg('Аккаунт создан. Теперь войдите в аккаунт.')
        return
      }
      setVerifyEmailAddr(email)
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
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      await verifyEmail({
        email: verifyEmailAddr || undefined,
        code: verifyCode.trim(),
      })
      setScreen('submitted')
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    if (resendTimer > 0) return
    try {
      await resendVerificationCode({ email: verifyEmailAddr || undefined })
      setResendTimer(60)
      setInfoMsg('Код отправлен повторно.')
    } catch (err) {
      handleError(err)
    }
  }

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      if (!forgotSent) {
        await forgotPassword({ identifier: forgotIdentifier.trim() })
        setForgotSent(true)
        setInfoMsg(EXPERT_GATE_COPY.forgot.subtitle)
      } else {
        if (!isStrongExpertPassword(newPassword)) {
          setErrorMsg('Новый пароль должен соответствовать требованиям.')
          setIsSubmitting(false)
          return
        }
        await resetPassword({
          identifier: forgotIdentifier.trim(),
          code: resetCode.trim(),
          new_password: newPassword,
        })
        setScreen('main')
        setMode('login')
        setForgotSent(false)
        setInfoMsg(EXPERT_GATE_COPY.forgot.successMessage)
      }
    } catch (err) {
      handleError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const toggleLanguage = (lang: Locale) => {
    setExpertLanguages((prev) =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter((item) => item !== lang)
          : prev
        : [...prev, lang],
    )
  }

  const toggleProfession = (id: string) => {
    setSelectedProfessionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const activeConsentModal = EXPERT_CONSENT_ITEMS.find(
    (c) => c.key === openConsentKey,
  )

  return (
    <div className="expert-gate">
      {/* ЛЕВАЯ СТРОГАЯ ПАНЕЛЬ (Тёмный графит #141518) */}
      <aside className="expert-gate__sidebar">
        <div className="expert-gate__sidebar-top">
          <Link to="/welcome" className="expert-gate__brand">
            {EXPERT_GATE_COPY.brand}
          </Link>
          <span className="expert-gate__badge">
            {EXPERT_GATE_COPY.portalBadge}
          </span>
        </div>

        <div className="expert-gate__sidebar-body">
          <h1 className="expert-gate__sidebar-title">
            {EXPERT_GATE_COPY.sidebarTitle}
          </h1>
          <p className="expert-gate__sidebar-sub">
            {EXPERT_GATE_COPY.sidebarSubtitle}
          </p>

          <div className="expert-gate__pillars">
            {EXPERT_GATE_COPY.pillars.map((pillar) => (
              <div key={pillar.num} className="expert-gate__pillar">
                <span className="expert-gate__pillar-num">{pillar.num}</span>
                <div>
                  <div className="expert-gate__pillar-title">
                    {pillar.title}
                  </div>
                  <div className="expert-gate__pillar-text">{pillar.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="expert-gate__sidebar-footer">
          <p className="expert-gate__security-note">
            {EXPERT_GATE_COPY.securityNote}
          </p>
          <Link to="/Usergate" className="expert-gate__student-link">
            {EXPERT_GATE_COPY.studentGateLink}
          </Link>
        </div>
      </aside>

      {/* ПРАВАЯ РАБОЧАЯ ОБЛАСТЬ */}
      <main className="expert-gate__workspace">
        <div className="expert-gate__card">
          {screen === 'main' && (
            <div className="expert-gate__tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`expert-gate__tab ${mode === 'login' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('login')
                  setLoginStep(1)
                  setErrorMsg(null)
                  setInfoMsg(null)
                }}
              >
                {EXPERT_GATE_COPY.tabs.login}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`expert-gate__tab ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('register')
                  setRegisterStep(1)
                  setErrorMsg(null)
                  setInfoMsg(null)
                }}
              >
                {EXPERT_GATE_COPY.tabs.register}
              </button>
            </div>
          )}

          {IS_MOCK_API && (
            <div className="expert-gate__mock-note">
              {EXPERT_GATE_COPY.mockHint}
            </div>
          )}

          {errorMsg && (
            <div
              className="expert-gate__alert expert-gate__alert--error"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="expert-gate__alert expert-gate__alert--info">
              {infoMsg}
            </div>
          )}

          {/* ВЕРИФИКАЦИЯ EMAIL */}
          {screen === 'verify' && (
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
                  onClick={() => {
                    setScreen('main')
                    setMode('login')
                  }}
                >
                  {EXPERT_GATE_COPY.verifyEmail.back}
                </button>
              </div>
            </form>
          )}

          {/* ЗАЯВКА ПРИНЯТА НА МОДЕРАЦИЮ */}
          {screen === 'submitted' && (
            <div className="expert-gate__form">
              <h2 className="expert-gate__heading">
                {EXPERT_GATE_COPY.submitted.title}
              </h2>
              <p className="expert-gate__subtext">
                {EXPERT_GATE_COPY.submitted.subtitle}
              </p>
              <button
                type="button"
                className="expert-gate__submit"
                onClick={() => {
                  setScreen('main')
                  setMode('login')
                  setLoginStep(1)
                }}
              >
                {EXPERT_GATE_COPY.submitted.toLogin}
              </button>
            </div>
          )}

          {/* СБРОС ПАРОЛЯ */}
          {screen === 'forgot' && (
            <form className="expert-gate__form" onSubmit={handleForgotSubmit}>
              <h2 className="expert-gate__heading">
                {EXPERT_GATE_COPY.forgot.title}
              </h2>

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
                onClick={() => {
                  setScreen('main')
                  setForgotSent(false)
                }}
              >
                {EXPERT_GATE_COPY.forgot.back}
              </button>
            </form>
          )}

          {/* ВХОД: ШАГ 1 */}
          {screen === 'main' && mode === 'login' && loginStep === 1 && (
            <form className="expert-gate__form" onSubmit={handleLoginStep1}>
              <h2 className="expert-gate__heading">
                {EXPERT_GATE_COPY.login.title}
              </h2>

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
                    aria-label={
                      showPassword ? 'Скрыть пароль' : 'Показать пароль'
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Скрыть' : 'Показать'}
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
                  onClick={() => {
                    setScreen('forgot')
                    setErrorMsg(null)
                  }}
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
          )}

          {/* ВХОД: ШАГ 2 (2FA) */}
          {screen === 'main' && mode === 'login' && loginStep === 2 && (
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
                onClick={() => setLoginStep(1)}
              >
                {EXPERT_GATE_COPY.twoFactor.back}
              </button>
            </form>
          )}

          {/* РЕГИСТРАЦИЯ ЭКСПЕРТА: 3-ШАГОВЫЙ ПРОГРЕСС */}
          {screen === 'main' && mode === 'register' && (
            <nav className="expert-gate__stepper" aria-label="Этапы заявки">
              {EXPERT_GATE_COPY.steps.map((label, idx) => {
                const stepNum = (idx + 1) as 1 | 2 | 3
                return (
                  <div
                    key={label}
                    className={`expert-gate__step ${
                      registerStep === stepNum ? 'is-active' : ''
                    } ${registerStep > stepNum ? 'is-done' : ''}`}
                  >
                    <span className="expert-gate__step-num">0{stepNum}</span>
                    <span className="expert-gate__step-label">{label}</span>
                  </div>
                )
              })}
            </nav>
          )}

          {/* ШАГ 1: УЧЁТНЫЕ ДАННЫЕ */}
          {screen === 'main' && mode === 'register' && registerStep === 1 && (
            <form className="expert-gate__form" onSubmit={handleRegisterStep1}>
              <label className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step1.fullNameLabel}</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  placeholder={EXPERT_GATE_COPY.step1.fullNamePlaceholder}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </label>

              <label className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step1.displayNameLabel}</span>
                <input
                  type="text"
                  required
                  value={displayName}
                  placeholder={EXPERT_GATE_COPY.step1.displayNamePlaceholder}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </label>

              <div className="expert-gate__row-2">
                <label className="expert-gate__field">
                  <span>{EXPERT_GATE_COPY.step1.emailLabel}</span>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    placeholder={EXPERT_GATE_COPY.step1.emailPlaceholder}
                    onChange={(e) => setRegEmail(e.target.value)}
                  />
                </label>

                <label className="expert-gate__field">
                  <span>{EXPERT_GATE_COPY.step1.phoneLabel}</span>
                  <input
                    type="tel"
                    value={regPhone}
                    placeholder={EXPERT_GATE_COPY.step1.phonePlaceholder}
                    onChange={(e) => setRegPhone(e.target.value)}
                  />
                </label>
              </div>

              <label className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step1.passwordLabel}</span>
                <div className="expert-gate__password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={regPassword}
                    placeholder={EXPERT_GATE_COPY.step1.passwordPlaceholder}
                    onChange={(e) => setRegPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="expert-gate__eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Скрыть' : 'Показать'}
                  </button>
                </div>
              </label>

              <ul className="expert-gate__pwd-rules">
                <li className={passwordRules.minLength ? 'is-met' : ''}>
                  10+ символов
                </li>
                <li className={passwordRules.hasUpper ? 'is-met' : ''}>
                  Заглавная буква
                </li>
                <li className={passwordRules.hasLower ? 'is-met' : ''}>
                  Строчная буква
                </li>
                <li className={passwordRules.hasDigit ? 'is-met' : ''}>Цифра</li>
                <li className={passwordRules.hasSpecial ? 'is-met' : ''}>
                  Спецсимвол
                </li>
              </ul>

              <label className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step1.confirmPasswordLabel}</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                />
              </label>

              <button type="submit" className="expert-gate__submit">
                {EXPERT_GATE_COPY.step1.nextBtn}
              </button>
            </form>
          )}

          {/* ШАГ 2: КВАЛИФИКАЦИЯ */}
          {screen === 'main' && mode === 'register' && registerStep === 2 && (
            <form className="expert-gate__form" onSubmit={handleRegisterStep2}>
              <div className="expert-gate__row-2">
                <label className="expert-gate__field">
                  <span>{EXPERT_GATE_COPY.step2.headlineLabel}</span>
                  <input
                    type="text"
                    required
                    value={headline}
                    placeholder={EXPERT_GATE_COPY.step2.headlinePlaceholder}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                </label>

                <label className="expert-gate__field">
                  <span>{EXPERT_GATE_COPY.step2.yearsLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                  />
                </label>
              </div>

              <label className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step2.educationLabel}</span>
                <input
                  type="text"
                  required
                  value={education}
                  placeholder={EXPERT_GATE_COPY.step2.educationPlaceholder}
                  onChange={(e) => setEducation(e.target.value)}
                />
              </label>

              <label className="expert-gate__field">
                <span>
                  {EXPERT_GATE_COPY.step2.descriptionLabel} (
                  {description.trim().length}/40)
                </span>
                <textarea
                  required
                  rows={3}
                  value={description}
                  placeholder={EXPERT_GATE_COPY.step2.descriptionPlaceholder}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <div className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step2.languagesLabel}</span>
                <div className="expert-gate__chips">
                  {EXPERT_LOCALES.map((loc) => (
                    <button
                      key={loc.value}
                      type="button"
                      className={`expert-gate__chip ${
                        expertLanguages.includes(loc.value) ? 'is-selected' : ''
                      }`}
                      onClick={() => toggleLanguage(loc.value)}
                    >
                      {loc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="expert-gate__field">
                <span>{EXPERT_GATE_COPY.step2.professionsLabel}</span>
                <div className="expert-gate__chips">
                  {professions.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      className={`expert-gate__chip ${
                        selectedProfessionIds.includes(prof.id)
                          ? 'is-selected'
                          : ''
                      }`}
                      onClick={() => toggleProfession(prof.id)}
                    >
                      {prof.title}
                    </button>
                  ))}
                </div>
              </div>

              <div className="expert-gate__row-2">
                <label className="expert-gate__field">
                  <span>{EXPERT_GATE_COPY.step2.photoUrlLabel}</span>
                  <input
                    type="url"
                    value={photoUrl}
                    placeholder={EXPERT_GATE_COPY.step2.photoUrlPlaceholder}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                  />
                </label>

                <label className="expert-gate__field">
                  <span>{EXPERT_GATE_COPY.step2.localeLabel}</span>
                  <select
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as Locale)}
                  >
                    {EXPERT_LOCALES.map((loc) => (
                      <option key={loc.value} value={loc.value}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="expert-gate__actions-row">
                <button
                  type="button"
                  className="expert-gate__back-btn"
                  onClick={() => setRegisterStep(1)}
                >
                  {EXPERT_GATE_COPY.step2.backBtn}
                </button>
                <button type="submit" className="expert-gate__submit">
                  {EXPERT_GATE_COPY.step2.nextBtn}
                </button>
              </div>
            </form>
          )}

          {/* ШАГ 3: ПРОВЕРКА ДАННЫХ И РЕГЛАМЕНТ */}
          {screen === 'main' && mode === 'register' && registerStep === 3 && (
            <form className="expert-gate__form" onSubmit={handleRegisterSubmit}>
              <h2 className="expert-gate__heading">
                {EXPERT_GATE_COPY.step3.title}
              </h2>

              <dl className="expert-gate__summary">
                <div>
                  <dt>ФИО</dt>
                  <dd>{fullName}</dd>
                </div>
                <div>
                  <dt>Публичное имя</dt>
                  <dd>{displayName}</dd>
                </div>
                <div>
                  <dt>Контакты</dt>
                  <dd>
                    {regEmail}
                    {regPhone ? `, ${regPhone}` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Специализация</dt>
                  <dd>
                    {headline} ({yearsExperience} лет)
                  </dd>
                </div>
                <div>
                  <dt>Часовой пояс</dt>
                  <dd>{detectedTimezone}</dd>
                </div>
              </dl>

              <div className="expert-gate__consents">
                {EXPERT_CONSENT_ITEMS.map((item) => {
                  const isPolicy = item.key === 'policy'
                  const checked = isPolicy
                    ? policyAccepted
                    : minorSafetyAccepted
                  return (
                    <div key={item.key} className="expert-gate__consent-row">
                      <label className="expert-gate__consent-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            isPolicy
                              ? setPolicyAccepted(e.target.checked)
                              : setMinorSafetyAccepted(e.target.checked)
                          }
                        />
                        <span>{item.label} *</span>
                      </label>
                      <button
                        type="button"
                        className="expert-gate__help-btn"
                        aria-label={`Подробнее: ${item.label}`}
                        onClick={() => setOpenConsentKey(item.key)}
                      >
                        ?
                      </button>
                    </div>
                  )
                })}
              </div>

              <p className="expert-gate__subtext">
                {EXPERT_GATE_COPY.step3.moderationNotice}
              </p>

              <div className="expert-gate__actions-row">
                <button
                  type="button"
                  className="expert-gate__back-btn"
                  onClick={() => setRegisterStep(2)}
                >
                  {EXPERT_GATE_COPY.step3.backBtn}
                </button>
                <button
                  type="submit"
                  className="expert-gate__submit"
                  disabled={isSubmitting}
                >
                  {EXPERT_GATE_COPY.step3.submitBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      {activeConsentModal && (
        <div
          className="expert-consent-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenConsentKey(null)
          }}
        >
          <div
            className="expert-consent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="expert-consent-title"
          >
            <h4 id="expert-consent-title">{activeConsentModal.modalTitle}</h4>
            <p>{activeConsentModal.modalText}</p>
            <button
              type="button"
              className="expert-gate__submit"
              onClick={() => setOpenConsentKey(null)}
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
