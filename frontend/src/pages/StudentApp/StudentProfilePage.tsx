import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { formatApiError } from '../../api/errorMessages'
import {
  getStudentProfile,
  updateStudentProfile,
} from '../../api/studentProfile'
import type {
  EducationStage,
  Locale,
  StudentProfileData,
} from '../../api/types'
import { useAuth } from '../../context/useAuth'
import {
  compressAvatarFile,
  getUserInitials,
  setStudentAvatar,
  useStudentAvatar,
} from '../../utils/studentAvatar'
import { ThemeSelector } from '../../components/ThemeSelector'
import { EDUCATION_STAGES, LOCALES } from '../UserGate/userGateData'
import { POPULAR_TIMEZONES, STUDENT_PROFILE_COPY } from './studentData'
import { StudentTariffPanel } from './StudentTariffPanel'
import './StudentProfilePage.scss'

function getAllTimezones(currentTz: string): string[] {
  const base = new Set<string>(POPULAR_TIMEZONES)
  if (currentTz) base.add(currentTz)
  try {
    const intlWithSupported = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[]
    }
    const supported = intlWithSupported.supportedValuesOf?.('timeZone')
    if (Array.isArray(supported)) {
      for (const tz of supported) {
        base.add(tz)
      }
    }
  } catch {
    // Fallback на популярные часовые пояса
  }
  return Array.from(base)
}

function getPreviewTime(tz: string): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())
  } catch {
    return '—'
  }
}

export function StudentProfilePage() {
  const { user, refreshMe } = useAuth()
  const avatarUrl = useStudentAvatar(user?.id)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [savedProfile, setSavedProfile] = useState<StudentProfileData | null>(
    null,
  )

  const [fullName, setFullName] = useState('')
  const [displayName, setDisplayName] = useState(user?.display_name || '')
  const [educationStage, setEducationStage] =
    useState<EducationStage>('school')
  const [gradeOrYear, setGradeOrYear] = useState('')
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Almaty')
  const [locale, setLocale] = useState<Locale>(user?.locale || 'ru')

  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState<string | null>(null)

  const [avatarError, setAvatarError] = useState<string | null>(null)

  const isLoading = Boolean(user?.id) && loadedUserId !== user?.id

  useEffect(() => {
    if (!user?.id) return
    let cancelled = false

    void getStudentProfile()
      .then((data) => {
        if (cancelled) return
        setSavedProfile(data)
        setFullName(data.full_name)
        setDisplayName(data.display_name)
        setEducationStage(data.education_stage)
        setGradeOrYear(data.grade_or_year)
        setTimezone(data.timezone)
        setLocale(data.locale)
        setLoadedUserId(user.id)
      })
      .catch((err) => {
        if (cancelled) return
        setFormError(formatApiError(err))
        setLoadedUserId(user.id)
      })

    return () => {
      cancelled = true
    }
  }, [user?.id])

  const timezonesList = useMemo(() => getAllTimezones(timezone), [timezone])

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file || !user?.id) return
    setAvatarError(null)
    try {
      const dataUrl = await compressAvatarFile(file)
      setStudentAvatar(user.id, dataUrl)
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : 'Не удалось загрузить фото.',
      )
    }
  }

  const handleReset = () => {
    if (!savedProfile) return
    setFullName(savedProfile.full_name)
    setDisplayName(savedProfile.display_name)
    setEducationStage(savedProfile.education_stage)
    setGradeOrYear(savedProfile.grade_or_year)
    setTimezone(savedProfile.timezone)
    setLocale(savedProfile.locale)
    setFormError(null)
    setFormSuccess(null)
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFormSuccess(null)

    const trimmedFull = fullName.trim()
    const trimmedDisplay = displayName.trim()
    const trimmedGrade = gradeOrYear.trim()

    if (!trimmedFull || !trimmedDisplay || !trimmedGrade) {
      setFormError('Заполните все обязательные поля профиля.')
      return
    }

    setIsSaving(true)
    try {
      const updated = await updateStudentProfile({
        full_name: trimmedFull,
        display_name: trimmedDisplay,
        education_stage: educationStage,
        grade_or_year: trimmedGrade,
        timezone,
        locale,
      })
      setSavedProfile(updated)
      setFormSuccess(STUDENT_PROFILE_COPY.saveSuccess)
      await refreshMe()
    } catch (err) {
      setFormError(formatApiError(err))
    } finally {
      setIsSaving(false)
    }
  }

  const stageLabel =
    EDUCATION_STAGES.find((s) => s.value === educationStage)?.label || ''

  return (
    <div className="profile-page">
      <header className="profile-page__header">
        <h1 className="profile-page__title">{STUDENT_PROFILE_COPY.title}</h1>
        <p className="profile-page__subtitle">
          {STUDENT_PROFILE_COPY.subtitle}
        </p>
      </header>

      {isLoading ? (
        <div className="profile-card">{STUDENT_PROFILE_COPY.loading}</div>
      ) : (
        <div className="profile-page__grid">
          <div className="profile-page__col">
            <section className="profile-card">
              <h2 className="profile-card__title">
                {STUDENT_PROFILE_COPY.avatarTitle}
              </h2>

              <div className="profile-avatar">
                <div className="profile-avatar__preview">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={displayName || 'Аватар'} />
                  ) : (
                    <span>
                      {getUserInitials(displayName || user?.display_name || '')}
                    </span>
                  )}
                </div>

                <div className="profile-avatar__body">
                  <div className="profile-avatar__name">
                    {displayName || user?.display_name}
                  </div>
                  <div className="profile-avatar__meta">
                    {[stageLabel, gradeOrYear].filter(Boolean).join(' · ')}
                  </div>

                  <div className="profile-avatar__actions">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        void handleAvatarFile(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                    <button
                      type="button"
                      className="profile-btn profile-btn--secondary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {STUDENT_PROFILE_COPY.uploadPhoto}
                    </button>
                    {avatarUrl && user?.id && (
                      <button
                        type="button"
                        className="profile-btn profile-btn--ghost"
                        onClick={() => setStudentAvatar(user.id, null)}
                      >
                        {STUDENT_PROFILE_COPY.removePhoto}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {avatarError && (
                <div
                  className="profile-alert profile-alert--error"
                  role="alert"
                >
                  {avatarError}
                </div>
              )}
            </section>

            <section className="profile-card">
              <h2 className="profile-card__title">Оформление</h2>
              <p className="profile-card__muted">
                Выберите светлую или тёмную тему интерфейса.
              </p>
              <ThemeSelector />
            </section>

            <section className="profile-card">
              <h2 className="profile-card__title">
                {STUDENT_PROFILE_COPY.aboutTitle}
              </h2>

              <form className="profile-form" onSubmit={handleSaveProfile}>
                <div className="profile-form__row-2">
                  <label className="profile-field">
                    <span>{STUDENT_PROFILE_COPY.fullNameLabel}</span>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </label>

                  <label className="profile-field">
                    <span>{STUDENT_PROFILE_COPY.displayNameLabel}</span>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </label>
                </div>

                <div className="profile-field">
                  <span>{STUDENT_PROFILE_COPY.stageLabel}</span>
                  <div className="profile-segmented">
                    {EDUCATION_STAGES.map((st) => (
                      <button
                        key={st.value}
                        type="button"
                        className={`profile-segmented__btn ${educationStage === st.value ? 'is-active' : ''}`}
                        onClick={() => setEducationStage(st.value)}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="profile-field">
                  <span>{STUDENT_PROFILE_COPY.gradeLabel}</span>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={gradeOrYear}
                    placeholder={STUDENT_PROFILE_COPY.gradePlaceholder}
                    onChange={(e) => setGradeOrYear(e.target.value)}
                  />
                </label>

                <div className="profile-field">
                  <div className="profile-field__label-row">
                    <span>{STUDENT_PROFILE_COPY.timezoneLabel}</span>
                    <button
                      type="button"
                      className="profile-link-inline"
                      onClick={() => {
                        const detected =
                          Intl.DateTimeFormat().resolvedOptions().timeZone
                        if (detected) setTimezone(detected)
                      }}
                    >
                      {STUDENT_PROFILE_COPY.detectTimezone}
                    </button>
                  </div>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    {timezonesList.map((tzOption) => (
                      <option key={tzOption} value={tzOption}>
                        {tzOption}
                      </option>
                    ))}
                  </select>
                  <div className="profile-card__hint">
                    {STUDENT_PROFILE_COPY.localTimeLabel}{' '}
                    <strong>{getPreviewTime(timezone)}</strong>
                  </div>
                </div>

                <div className="profile-field">
                  <span>{STUDENT_PROFILE_COPY.localeLabel}</span>
                  <div className="profile-segmented">
                    {LOCALES.map((loc) => (
                      <button
                        key={loc.value}
                        type="button"
                        className={`profile-segmented__btn ${locale === loc.value ? 'is-active' : ''}`}
                        onClick={() => setLocale(loc.value)}
                      >
                        {loc.label}
                      </button>
                    ))}
                  </div>
                </div>

                {formError && (
                  <div
                    className="profile-alert profile-alert--error"
                    role="alert"
                  >
                    {formError}
                  </div>
                )}
                {formSuccess && (
                  <div className="profile-alert profile-alert--success">
                    {formSuccess}
                  </div>
                )}

                <div className="profile-form__actions">
                  <button
                    type="button"
                    className="profile-btn profile-btn--secondary"
                    disabled={!savedProfile || isSaving}
                    onClick={handleReset}
                  >
                    {STUDENT_PROFILE_COPY.resetBtn}
                  </button>
                  <button
                    type="submit"
                    className="profile-btn profile-btn--primary"
                    disabled={isSaving}
                  >
                    {isSaving
                      ? STUDENT_PROFILE_COPY.savingBtn
                      : STUDENT_PROFILE_COPY.saveBtn}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <div className="profile-page__col">
            <StudentTariffPanel
              timezone={timezone || user?.timezone || 'Asia/Almaty'}
            />
          </div>
        </div>
      )}
    </div>
  )
}
