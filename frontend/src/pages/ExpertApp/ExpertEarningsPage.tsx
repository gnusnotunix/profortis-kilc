import { useEffect, useState } from 'react'
import { formatApiError } from '../../api/errorMessages'
import {
  getMyEarnings,
  getMyEarningsLessons,
  getMyExpertReviews,
} from '../../api/expertApp'
import type {
  EarningsLessonItem,
  EarningsResponse,
  ExpertReview,
} from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz, formatMoneyMinor } from '../../utils/format'

export function ExpertEarningsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [earnings, setEarnings] = useState<EarningsResponse | null>(null)
  const [lessonItems, setLessonItems] = useState<EarningsLessonItem[]>([])
  const [reviews, setReviews] = useState<ExpertReview[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      getMyEarnings(),
      getMyEarningsLessons(),
      getMyExpertReviews(),
    ])
      .then(([earnRes, lessonsRes, revRes]) => {
        if (cancelled) return
        setEarnings(earnRes)
        setLessonItems(lessonsRes.items)
        setReviews(revRes.items)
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

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : '—'

  return (
    <div className="expert-page">
      <header className="expert-page__header">
        <div>
          <h1>Доход и отзывы</h1>
          <p>Статистика начислений по урокам и обратная связь от учеников.</p>
        </div>
      </header>

      {errorMsg && (
        <div className="expert-alert expert-alert--error" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="expert-kpi-grid">
        <div className="expert-kpi-card">
          <span className="expert-kpi-card__label">Итого заработано</span>
          <strong className="expert-kpi-card__value">
            {earnings
              ? formatMoneyMinor(earnings.total_earned_minor, earnings.currency)
              : '0 ₸'}
          </strong>
        </div>
        <div className="expert-kpi-card">
          <span className="expert-kpi-card__label">Оплаченных уроков</span>
          <strong className="expert-kpi-card__value">
            {earnings?.lessons_count ?? 0}
          </strong>
        </div>
        <div className="expert-kpi-card">
          <span className="expert-kpi-card__label">Средняя оценка</span>
          <strong className="expert-kpi-card__value">★ {avgRating}</strong>
        </div>
      </div>

      <div className="expert-split">
        <section className="expert-card">
          <h2 className="expert-card__title">Начисления по урокам</h2>
          {!isLoaded ? (
            <p className="expert-card__muted">Загружаем...</p>
          ) : lessonItems.length === 0 ? (
            <p className="expert-card__muted">Начислений пока нет.</p>
          ) : (
            <div className="expert-list">
              {lessonItems.map((item) => (
                <div key={item.lesson_id} className="expert-row">
                  <div className="expert-row__main">
                    <span className="expert-row__title">
                      Доля эксперта:{' '}
                      {formatMoneyMinor(
                        item.expert_share.amount_minor,
                        item.expert_share.currency,
                      )}
                    </span>
                    <span className="expert-row__meta">
                      Сумма:{' '}
                      {formatMoneyMinor(
                        item.gross.amount_minor,
                        item.gross.currency,
                      )}{' '}
                      · Комиссия:{' '}
                      {formatMoneyMinor(
                        item.commission.amount_minor,
                        item.commission.currency,
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="expert-card">
          <h2 className="expert-card__title">Отзывы студентов</h2>
          {!isLoaded ? (
            <p className="expert-card__muted">Загружаем...</p>
          ) : reviews.length === 0 ? (
            <p className="expert-card__muted">Отзывов пока нет.</p>
          ) : (
            <div className="expert-list">
              {reviews.map((rev, idx) => (
                <article key={rev.id || idx} className="expert-row">
                  <div className="expert-row__main">
                    <div className="expert-row__title">
                      {rev.student_label} · ★ {rev.rating}
                    </div>
                    {rev.text && <p style={{ margin: '4px 0' }}>{rev.text}</p>}
                    <span className="expert-row__meta">
                      {formatDateTimeInTz(rev.created_at, timezone)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
