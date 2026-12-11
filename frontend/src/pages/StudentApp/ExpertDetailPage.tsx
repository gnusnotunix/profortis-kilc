import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  getExpertById,
  getExpertReviews,
  getExpertSlots,
} from '../../api/catalog'
import type {
  ExpertDetail,
  ExpertReview,
  ExpertSlot,
} from '../../api/types'
import { useAuth } from '../../context/useAuth'
import {
  formatDateHeadingInTz,
  formatDateKeyInTz,
  formatDateTimeInTz,
  formatTimeInTz,
} from '../../utils/format'
import { BookingConfirmModal } from './BookingConfirmModal'
import { EXPERT_DETAIL_COPY, LANGUAGE_LABELS } from './studentData'
import './ExpertDetailPage.scss'

export function ExpertDetailPage() {
  const { expertId } = useParams<{ expertId: string }>()
  const { user } = useAuth()
  const tz = user?.timezone || 'Asia/Almaty'

  const [expert, setExpert] = useState<ExpertDetail | null>(null)
  const [slots, setSlots] = useState<ExpertSlot[]>([])
  const [reviews, setReviews] = useState<ExpertReview[]>([])
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [loadedForId, setLoadedForId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isLoading = Boolean(expertId) && loadedForId !== expertId

  const loadSlots = useCallback(async () => {
    if (!expertId) return
    const list = await getExpertSlots(expertId, { kind: 'intro' })
    setSlots(list)
    setSelectedSlot((prev) =>
      prev && list.some((s) => s.start_at === prev) ? prev : null,
    )
  }, [expertId])

  useEffect(() => {
    if (!expertId) return
    let cancelled = false

    void Promise.all([
      getExpertById(expertId),
      getExpertSlots(expertId, { kind: 'intro' }),
      getExpertReviews(expertId),
    ])
      .then(([exp, sl, rev]) => {
        if (cancelled) return
        setExpert(exp)
        setSlots(sl)
        setReviews(rev.items)
        setError(null)
        setLoadedForId(expertId)
      })
      .catch(() => {
        if (cancelled) return
        setError('Не удалось загрузить профиль эксперта.')
        setLoadedForId(expertId)
      })

    return () => {
      cancelled = true
    }
  }, [expertId])

  useEffect(() => {
    if (!expertId || isModalOpen) return
    const id = window.setInterval(() => {
      if (!document.hidden) {
        void loadSlots().catch(() => {})
      }
    }, 15_000)
    return () => window.clearInterval(id)
  }, [expertId, isModalOpen, loadSlots])

  // Группировка слотов по локальной дате студента (слоты уже посчитаны сервером)
  const groupedSlots = slots.reduce<
    { key: string; heading: string; items: ExpertSlot[] }[]
  >((acc, slot) => {
    const key = formatDateKeyInTz(slot.start_at, tz)
    const existing = acc.find((g) => g.key === key)
    if (existing) {
      existing.items.push(slot)
    } else {
      acc.push({
        key,
        heading: formatDateHeadingInTz(slot.start_at, tz),
        items: [slot],
      })
    }
    return acc
  }, [])

  if (isLoading) {
    return <div className="expert-detail__state">Загружаем профиль...</div>
  }

  if (error || !expert) {
    return (
      <div className="expert-detail__state">
        <p>{error || 'Эксперт не найден'}</p>
        <Link to="/student/catalog">{EXPERT_DETAIL_COPY.backToCatalog}</Link>
      </div>
    )
  }

  return (
    <div className="expert-detail">
      <Link to="/student/catalog" className="expert-detail__back">
        {EXPERT_DETAIL_COPY.backToCatalog}
      </Link>

      <div className="expert-detail__layout">
        {/* Левая колонка: профиль и анонимные отзывы */}
        <div className="expert-detail__main">
          <section className="expert-detail__card">
            <div className="expert-detail__hero">
              <div className="expert-detail__avatar" aria-hidden="true">
                {expert.display_name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h1 className="expert-detail__name">{expert.display_name}</h1>
                <p className="expert-detail__headline">{expert.headline}</p>
                <div className="expert-detail__stats">
                  <span>
                    ★ {expert.rating_avg.toFixed(1)} ({expert.rating_count})
                  </span>
                  <span>Опыт: {expert.years_experience} лет</span>
                  <span>
                    Языки:{' '}
                    {expert.languages.map((l) => LANGUAGE_LABELS[l]).join(', ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="expert-detail__tags">
              {expert.professions.map((p) => (
                <span key={p.slug} className="expert-detail__tag">
                  {p.title}
                </span>
              ))}
            </div>
          </section>

          <section className="expert-detail__card">
            <h2 className="expert-detail__section-title">
              {EXPERT_DETAIL_COPY.aboutTitle}
            </h2>
            <p className="expert-detail__text">{expert.description}</p>

            <h2 className="expert-detail__section-title">
              {EXPERT_DETAIL_COPY.educationTitle}
            </h2>
            <p className="expert-detail__text">{expert.education}</p>
          </section>

          <section className="expert-detail__card">
            <h2 className="expert-detail__section-title">
              {EXPERT_DETAIL_COPY.reviewsTitle}
            </h2>
            {reviews.length === 0 ? (
              <p className="expert-detail__text">
                {EXPERT_DETAIL_COPY.noReviews}
              </p>
            ) : (
              <div className="expert-detail__reviews">
                {reviews.map((rev, idx) => (
                  <article
                    key={`${rev.created_at}-${idx}`}
                    className="expert-detail__review"
                  >
                    <div className="expert-detail__review-top">
                      <strong>{rev.student_label}</strong>
                      <span>★ {rev.rating}</span>
                    </div>
                    {rev.text && <p>{rev.text}</p>}
                    <time>{formatDateTimeInTz(rev.created_at, tz)}</time>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Правая колонка: виджет выбора слота */}
        <aside className="expert-detail__booking">
          <div className="expert-detail__booking-card">
            <span className="expert-detail__booking-badge">
              {EXPERT_DETAIL_COPY.bookingBadge}
            </span>
            <div className="expert-detail__tz">
              {EXPERT_DETAIL_COPY.timezonePrefix} <strong>{tz}</strong>
            </div>

            <div className="expert-detail__slots-label">
              {EXPERT_DETAIL_COPY.selectSlotHint}
            </div>

            {groupedSlots.length === 0 ? (
              <p className="expert-detail__text">
                {EXPERT_DETAIL_COPY.noSlots}
              </p>
            ) : (
              <div className="expert-detail__days">
                {groupedSlots.map((day) => (
                  <div key={day.key} className="expert-detail__day">
                    <div className="expert-detail__day-title">{day.heading}</div>
                    <div className="expert-detail__day-slots">
                      {day.items.map((slot) => {
                        const active = selectedSlot === slot.start_at
                        return (
                          <button
                            key={slot.start_at}
                            type="button"
                            className={`expert-detail__slot-btn ${
                              active ? 'is-selected' : ''
                            }`}
                            onClick={() => setSelectedSlot(slot.start_at)}
                          >
                            {formatTimeInTz(slot.start_at, tz)}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="expert-detail__book-btn"
              disabled={!selectedSlot}
              onClick={() => setIsModalOpen(true)}
            >
              {EXPERT_DETAIL_COPY.bookButton}
            </button>
          </div>
        </aside>
      </div>

      {isModalOpen && selectedSlot && (
        <BookingConfirmModal
          expertId={expert.id}
          expertName={expert.display_name}
          slotStartAt={selectedSlot}
          timeZone={tz}
          onClose={() => setIsModalOpen(false)}
          onSlotsStale={() => void loadSlots()}
        />
      )}
    </div>
  )
}
