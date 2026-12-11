import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import {
  calculateAgeFromDob,
  normalizeEmail,
  normalizePhone,
  registerStudent,
} from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import type {
  EducationStage,
  Locale,
  RegisterConsentInput,
} from '../../api/types'
import { UserConsents } from './UserConsents'
import {
  EDUCATION_STAGES,
  LOCALES,
  USER_GATE_COPY,
} from './userGateData'

interface UserRegisterFormProps {
  showPassword: boolean
  onToggleShowPassword: () => void
  onStepChange: (step: 1 | 2) => void
  onTriggerPulse: () => void
  onError: (msg: string | null) => void
  onSuccessMood: () => void
  onRegisteredActive: (phone: string) => void
  onRequireVerify: (email: string, phone: string) => void
}

function buildConsents(isMinor: boolean): RegisterConsentInput[] {
  const grantedBy = isMinor ? 'guardian' : 'self'
  return [
    { type: 'terms', granted_by: grantedBy, text_version: 'v1' },
    { type: 'privacy', granted_by: grantedBy, text_version: 'v1' },
  ]
}

export function UserRegisterForm({
  showPassword,
  onToggleShowPassword,
  onStepChange,
  onTriggerPulse,
  onError,
  onSuccessMood,
  onRegisteredActive,
  onRequireVerify,
}: UserRegisterFormProps) {
  const [registerStep, setRegisterStep] = useState<1 | 2>(1)
  const [isSubmitting, setIsSubmitting] = useState(false)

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

  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [recordingAccepted, setRecordingAccepted] = useState(false)

  const studentAge = calculateAgeFromDob(dateOfBirth)
  const isMinorStudent = studentAge !== null && studentAge < 18

  const handleRegisterStep1 = (e: FormEvent) => {
    e.preventDefault()
    onTriggerPulse()
    onError(null)

    if (!regEmail.trim() && !regPhone.trim()) {
      onError('Укажите email или телефон.')
      return
    }
    if (regPassword.length < 8) {
      onError('Пароль должен содержать минимум 8 символов.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      onError('Пароли не совпадают.')
      return
    }

    if (showPassword) onToggleShowPassword()
    setRegisterStep(2)
    onStepChange(2)
  }

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault()
    onTriggerPulse()
    onError(null)

    if (!policyAccepted) {
      onError('Необходимо принять политику организации.')
      return
    }

    const trimmedGrade = gradeOrYear.trim()
    if (!trimmedGrade || trimmedGrade.length > 32) {
      onError('Укажите класс или курс (до 32 символов).')
      return
    }

    const timezone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Almaty'
    const email = normalizeEmail(regEmail)
    const phone = normalizePhone(regPhone)

    setIsSubmitting(true)
    try {
      const created = await registerStudent({
        full_name: fullName.trim(),
        display_name: displayName.trim(),
        email,
        phone,
        password: regPassword,
        date_of_birth: dateOfBirth,
        education_stage: educationStage,
        grade_or_year: trimmedGrade,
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

      if (created.status === 'active' || !email) {
        onSuccessMood()
        onRegisteredActive(phone || '')
      } else {
        onRequireVerify(email, phone || '')
      }
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (registerStep === 1) {
    return (
      <form className="auth-gate__form" onSubmit={handleRegisterStep1}>
        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.registerStep1.fullNameLabel}</span>
          <input
            type="text"
            required
            value={fullName}
            placeholder={USER_GATE_COPY.registerStep1.fullNamePlaceholder}
            onChange={(e) => {
              onTriggerPulse()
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
            placeholder={USER_GATE_COPY.registerStep1.displayNamePlaceholder}
            onChange={(e) => {
              onTriggerPulse()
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
                onTriggerPulse()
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
                onTriggerPulse()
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
              placeholder={USER_GATE_COPY.registerStep1.passwordPlaceholder}
              onChange={(e) => {
                onTriggerPulse()
                setRegPassword(e.target.value)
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

        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.registerStep1.confirmPasswordLabel}</span>
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            value={regConfirmPassword}
            onChange={(e) => {
              onTriggerPulse()
              setRegConfirmPassword(e.target.value)
            }}
          />
        </label>

        <button type="submit" className="auth-gate__submit">
          {USER_GATE_COPY.registerStep1.nextBtn}
        </button>
      </form>
    )
  }

  return (
    <form className="auth-gate__form" onSubmit={handleRegisterSubmit}>
      <div className="auth-gate__row-2">
        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.registerStep2.dobLabel}</span>
          <input
            type="date"
            required
            value={dateOfBirth}
            onChange={(e) => {
              onTriggerPulse()
              setDateOfBirth(e.target.value)
            }}
          />
        </label>

        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.registerStep2.stageLabel}</span>
          <select
            value={educationStage}
            onChange={(e) => {
              onTriggerPulse()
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
            maxLength={32}
            required
            value={gradeOrYear}
            placeholder={USER_GATE_COPY.registerStep2.gradePlaceholder}
            onChange={(e) => {
              onTriggerPulse()
              setGradeOrYear(e.target.value)
            }}
          />
        </label>

        <label className="auth-gate__field">
          <span>{USER_GATE_COPY.registerStep2.localeLabel}</span>
          <select
            value={locale}
            onChange={(e) => {
              onTriggerPulse()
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
                onTriggerPulse()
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
                  onTriggerPulse()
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
                  onTriggerPulse()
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
        onInteract={onTriggerPulse}
      />

      <div className="auth-gate__actions-row">
        <button
          type="button"
          className="auth-gate__back-btn"
          onClick={() => {
            onTriggerPulse()
            setRegisterStep(1)
            onStepChange(1)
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
  )
}
