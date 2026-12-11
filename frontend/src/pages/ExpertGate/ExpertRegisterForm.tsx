import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import {
  getProfessions,
  normalizeEmail,
  normalizePhone,
  registerExpert,
} from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import type { Locale, ProfessionItem } from '../../api/types'
import {
  evaluateExpertPassword,
  EXPERT_CONSENT_ITEMS,
  EXPERT_GATE_COPY,
  EXPERT_LOCALES,
  isStrongExpertPassword,
  isValidHttpsUrl,
} from './expertGateData'

interface ExpertRegisterFormProps {
  onError: (msg: string | null) => void
  onRegisteredActive: (phone: string) => void
  onRequireVerify: (email: string) => void
}

export function ExpertRegisterForm({
  onError,
  onRegisteredActive,
  onRequireVerify,
}: ExpertRegisterFormProps) {
  const [registerStep, setRegisterStep] = useState<1 | 2 | 3>(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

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
    void getProfessions()
      .then((items) => setProfessions(items))
      .catch(() => {})
  }, [])

  const passwordRules = evaluateExpertPassword(regPassword)
  const activeConsentModal = EXPERT_CONSENT_ITEMS.find(
    (c) => c.key === openConsentKey,
  )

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

  const handleRegisterStep1 = (e: FormEvent) => {
    e.preventDefault()
    onError(null)

    const words = fullName.trim().split(/\s+/).filter(Boolean)
    if (words.length < 2) {
      onError('Укажите полные ФИО (минимум 2 слова).')
      return
    }
    if (displayName.trim().length < 2) {
      onError('Публичное имя должно содержать минимум 2 символа.')
      return
    }
    const email = normalizeEmail(regEmail)
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      onError('Укажите корректный email для верификации.')
      return
    }
    if (
      regPhone.trim() &&
      !/^\+?\d{10,15}$/.test(normalizePhone(regPhone) || '')
    ) {
      onError('Укажите телефон в формате E.164 (например +77001234567).')
      return
    }
    if (!isStrongExpertPassword(regPassword)) {
      onError('Пароль не соответствует требованиям безопасности.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      onError('Пароли не совпадают.')
      return
    }

    setShowPassword(false)
    setRegisterStep(2)
  }

  const handleRegisterStep2 = (e: FormEvent) => {
    e.preventDefault()
    onError(null)

    if (headline.trim().length < 10) {
      onError('Краткая специализация должна содержать минимум 10 символов.')
      return
    }
    const exp = Number(yearsExperience)
    if (!Number.isInteger(exp) || exp < 1 || exp > 60) {
      onError('Укажите опыт работы от 1 до 60 лет.')
      return
    }
    if (education.trim().length < 10) {
      onError('Укажите образование и сертификации (минимум 10 символов).')
      return
    }
    if (description.trim().length < 40) {
      onError('Описание опыта должно содержать минимум 40 символов.')
      return
    }
    if (selectedProfessionIds.length === 0) {
      onError('Выберите хотя бы одну профессию.')
      return
    }
    if (!isValidHttpsUrl(photoUrl)) {
      onError('Ссылка на фото должна начинаться с https://')
      return
    }

    setRegisterStep(3)
  }

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault()
    onError(null)

    if (!policyAccepted || !minorSafetyAccepted) {
      onError('Необходимо принять оба обязательных регламента.')
      return
    }

    const email = normalizeEmail(regEmail)
    const phone = normalizePhone(regPhone)

    setIsSubmitting(true)
    try {
      const created = await registerExpert({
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

      if (created.status === 'active' || !email) {
        onRegisteredActive(phone || '')
        return
      }
      onRequireVerify(email)
    } catch (err) {
      onError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="expert-gate__stepper" aria-label="Этапы заявки">
        {EXPERT_GATE_COPY.steps.map((label, idx) => {
          const stepNum = idx + 1
          const isActive = registerStep === stepNum
          const isDone = registerStep > stepNum
          return (
            <div
              key={label}
              className={`expert-gate__step ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
            >
              <span className="expert-gate__step-num">{stepNum}</span>
              <span className="expert-gate__step-label">{label}</span>
            </div>
          )
        })}
      </div>

      {registerStep === 1 && (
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
                value={regPassword}
                placeholder={EXPERT_GATE_COPY.step1.passwordPlaceholder}
                onChange={(e) => setRegPassword(e.target.value)}
              />
              <button
                type="button"
                className="expert-gate__eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <ul className="expert-gate__pwd-rules">
            <li className={passwordRules.minLength ? 'is-ok' : ''}>
              Минимум 10 символов
            </li>
            <li className={passwordRules.hasUpper ? 'is-ok' : ''}>
              Заглавная буква
            </li>
            <li className={passwordRules.hasLower ? 'is-ok' : ''}>
              Строчная буква
            </li>
            <li className={passwordRules.hasDigit ? 'is-ok' : ''}>Цифра</li>
            <li className={passwordRules.hasSpecial ? 'is-ok' : ''}>
              Спецсимвол (!@#$...)
            </li>
          </ul>

          <label className="expert-gate__field">
            <span>{EXPERT_GATE_COPY.step1.confirmPasswordLabel}</span>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={regConfirmPassword}
              onChange={(e) => setRegConfirmPassword(e.target.value)}
            />
          </label>

          <button type="submit" className="expert-gate__submit">
            {EXPERT_GATE_COPY.step1.nextBtn}
          </button>
        </form>
      )}

      {registerStep === 2 && (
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
            <span>{EXPERT_GATE_COPY.step2.descriptionLabel}</span>
            <textarea
              rows={3}
              required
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
                  className={`expert-gate__chip ${expertLanguages.includes(loc.value) ? 'is-selected' : ''}`}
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
                  className={`expert-gate__chip ${selectedProfessionIds.includes(prof.id) ? 'is-selected' : ''}`}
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

          <div className="expert-gate__tz-note">
            {EXPERT_GATE_COPY.step2.timezoneLabel}:{' '}
            <strong>{detectedTimezone}</strong>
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

      {registerStep === 3 && (
        <form className="expert-gate__form" onSubmit={handleRegisterSubmit}>
          <h2 className="expert-gate__heading">
            {EXPERT_GATE_COPY.step3.title}
          </h2>

          <div className="expert-gate__summary">
            <div>
              <span>ФИО / Публично:</span>
              <strong>
                {fullName} ({displayName})
              </strong>
            </div>
            <div>
              <span>Email:</span>
              <strong>{regEmail}</strong>
            </div>
            <div>
              <span>Специализация:</span>
              <strong>
                {headline} ({yearsExperience} лет)
              </strong>
            </div>
            <div>
              <span>Языки / Часовой пояс:</span>
              <strong>
                {expertLanguages.join(', ').toUpperCase()} · {detectedTimezone}
              </strong>
            </div>
          </div>

          <p className="expert-gate__notice">
            {EXPERT_GATE_COPY.step3.moderationNotice}
          </p>

          <div className="expert-gate__consents">
            {EXPERT_CONSENT_ITEMS.map((item) => {
              const checked =
                item.key === 'policy' ? policyAccepted : minorSafetyAccepted
              return (
                <div key={item.key} className="expert-gate__consent-row">
                  <label className="expert-gate__checkbox-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        item.key === 'policy'
                          ? setPolicyAccepted(e.target.checked)
                          : setMinorSafetyAccepted(e.target.checked)
                      }
                    />
                    <span>{item.label}</span>
                  </label>
                  <button
                    type="button"
                    className="expert-gate__help-btn"
                    aria-label={`Подробнее: ${item.modalTitle}`}
                    onClick={() => setOpenConsentKey(item.key)}
                  >
                    ?
                  </button>
                </div>
              )
            })}
          </div>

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

      {activeConsentModal && (
        <div
          className="expert-gate__modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpenConsentKey(null)}
        >
          <div
            className="expert-gate__modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>{activeConsentModal.modalTitle}</h3>
            <p>{activeConsentModal.modalText}</p>
            <button
              type="button"
              className="expert-gate__submit"
              onClick={() => setOpenConsentKey(null)}
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
    </>
  )
}
