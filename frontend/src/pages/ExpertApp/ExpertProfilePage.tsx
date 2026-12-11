import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getProfessions } from '../../api/auth'
import { formatApiError } from '../../api/errorMessages'
import {
  getMyExpertProfile,
  updateMyExpertProfile,
} from '../../api/expertApp'
import type { Locale, ProfessionItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import {
  compressAvatarFile,
  getUserInitials,
  setStudentAvatar,
  useStudentAvatar,
} from '../../utils/studentAvatar'
import { ThemeSelector } from '../../components/ThemeSelector'
import { EXPERT_LOCALES } from '../ExpertGate/expertGateData'

export function ExpertProfilePage() {
  const { user } = useAuth()
  const avatarUrl = useStudentAvatar(user?.id)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [headline, setHeadline] = useState('')
  const [education, setEducation] = useState('')
  const [description, setDescription] = useState('')
  const [languages, setLanguages] = useState<Locale[]>(['ru'])
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([])
  const [allProfessions, setAllProfessions] = useState<ProfessionItem[]>([])

  const [isLoaded, setIsLoaded] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void Promise.all([getMyExpertProfile(), getProfessions()])
      .then(([profile, profs]) => {
        if (cancelled) return
        setHeadline(profile.headline)
        setEducation(profile.education)
        setDescription(profile.description)
        setLanguages(profile.languages.length > 0 ? profile.languages : ['ru'])
        setSelectedSlugs(profile.professions.map((p) => p.slug))
        setAllProfessions(profs)
        setIsLoaded(true)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(formatApiError(err))
        setIsLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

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

  const toggleLanguage = (lang: Locale) => {
    setLanguages((prev) =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter((item) => item !== lang)
          : prev
        : [...prev, lang],
    )
  }

  const toggleProfession = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug)
        ? prev.length > 1
          ? prev.filter((item) => item !== slug)
          : prev
        : [...prev, slug],
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    if (selectedSlugs.length === 0) {
      setErrorMsg('Выберите хотя бы одну профессию.')
      return
    }
    setIsSaving(true)
    try {
      await updateMyExpertProfile({
        headline: headline.trim(),
        education: education.trim(),
        description: description.trim(),
        languages,
        professions: selectedSlugs,
      })
      setSuccessMsg('Профиль эксперта обновлён.')
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="expert-page">
      <header className="expert-page__header">
        <div>
          <h1>Профиль эксперта</h1>
          <p>
            Публичная информация, специализация, языки и направления в каталоге.
          </p>
        </div>
      </header>

      <section className="expert-card">
        <h2 className="expert-card__title">Фото профиля</h2>
        <div className="expert-avatar-hero">
          <div className="expert-avatar-hero__preview">
            {avatarUrl ? (
              <img src={avatarUrl} alt={user?.display_name || 'Эксперт'} />
            ) : (
              <span>{getUserInitials(user?.display_name || '')}</span>
            )}
          </div>
          <div className="expert-avatar-hero__actions">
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
              className="expert-btn expert-btn--secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              Загрузить фото
            </button>
            {avatarUrl && user?.id && (
              <button
                type="button"
                className="expert-btn expert-btn--danger"
                onClick={() => setStudentAvatar(user.id, null)}
              >
                Удалить
              </button>
            )}
          </div>
        </div>
        {avatarError && (
          <div className="expert-alert expert-alert--error" role="alert">
            {avatarError}
          </div>
        )}
      </section>

      <section className="expert-card">
        <h2 className="expert-card__title">Оформление</h2>
        <p className="expert-card__muted">
          Выберите светлую или тёмную тему интерфейса.
        </p>
        <ThemeSelector />
      </section>

      <section className="expert-card">
        <h2 className="expert-card__title">Профессиональная анкета</h2>
        {!isLoaded ? (
          <p className="expert-card__muted">Загружаем профиль...</p>
        ) : (
          <form className="expert-list" onSubmit={handleSubmit}>
            <label className="expert-field">
              <span>Специализация (headline)</span>
              <input
                type="text"
                required
                maxLength={200}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
              />
            </label>

            <label className="expert-field">
              <span>Образование и сертификации</span>
              <input
                type="text"
                required
                value={education}
                onChange={(e) => setEducation(e.target.value)}
              />
            </label>

            <label className="expert-field">
              <span>Опыт и методика работы</span>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <div className="expert-field">
              <span>Языки консультаций</span>
              <div className="expert-chips">
                {EXPERT_LOCALES.map((loc) => (
                  <button
                    key={loc.value}
                    type="button"
                    className={`expert-chip ${languages.includes(loc.value) ? 'is-selected' : ''}`}
                    onClick={() => toggleLanguage(loc.value)}
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            </div>

            {allProfessions.length > 0 && (
              <div className="expert-field">
                <span>Направления (профессии)</span>
                <div className="expert-chips">
                  {allProfessions.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      className={`expert-chip ${selectedSlugs.includes(prof.slug) ? 'is-selected' : ''}`}
                      onClick={() => toggleProfession(prof.slug)}
                    >
                      {prof.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="expert-alert expert-alert--error" role="alert">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="expert-alert expert-alert--success">
                {successMsg}
              </div>
            )}

            <div>
              <button
                type="submit"
                className="expert-btn expert-btn--primary"
                disabled={isSaving}
              >
                {isSaving ? 'Сохраняем...' : 'Сохранить изменения'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
