import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formatApiError } from '../../api/errorMessages'
import {
  cancelExpertLesson,
  getMyEarnings,
  getMyExpertLessons,
  getMyExpertStudents,
} from '../../api/expertApp'
import type { EarningsResponse, LessonItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz, formatMoneyMinor } from '../../utils/format'
import { LESSON_STATUS_LABELS } from './expertData'

type LessonFilter = 'all' | 'scheduled' | 'completed' | 'cancelled'

export function ExpertLessonsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [lessons, setLessons] = useState<LessonItem[]>([])
  const [earnings, setEarnings] = useState<EarningsResponse | null>(null)
  const [studentsCount, setStudentsCount] = useState(0)
  const [filter, setFilter] = useState<LessonFilter>('all')

  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const requestKey = `${filter}|${reloadNonce}`
  const isLoading = loadedKey !== requestKey

  useEffect(() => {
    let cancelled = false
    const apiStatus =
      filter === 'scheduled' || filter === 'completed' ? filter : undefined

    void Promise.all([
      getMyExpertLessons({ status: apiStatus }),
      getMyEarnings(),
      getMyExpertStudents(),
    ])
      .then(([lessonsRes, earningsRes, studentsRes]) => {
        if (cancelled) return
        setLessons(lessonsRes.items)
        setEarnings(earningsRes)
        setStudentsCount(studentsRes.items.length)
        setErrorMsg(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(formatApiError(err))
        setLoadedKey(requestKey)
      })

    return () => {
      cancelled = true
    }
  }, [filter, requestKey])

  useEffect(() => {
    const pollId = window.setInterval(() => {
      if (!document.hidden) setReloadNonce((n) => n + 1)
    }, 10_000)
    const tickId = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => {
      window.clearInterval(pollId)
      window.clearInterval(tickId)
    }
  }, [])

  const visibleLessons =
    filter === 'cancelled'
      ? lessons.filter(
          (l) =>
            l.status === 'cancelled_by_expert' ||
            l.status === 'cancelled_by_student',
        )
      : lessons

  const handleConfirmCancel = async (lessonId: string) => {
    if (!cancelReason.trim() || isCancelling) return
    setIsCancelling(true)
    setErrorMsg(null)
    try {
      await cancelExpertLesson(lessonId, cancelReason.trim())
      setCancellingId(null)
      setCancelReason('')
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div className="expert-page">
      <header className="expert-page__header">
        <div>
          <h1>Уроки</h1>
          <p>Предстоящие консультации, история занятий и быстрая отмена.</p>
        </div>
      </header>

      <div className="expert-kpi-grid">
        <div className="expert-kpi-card">
          <span className="expert-kpi-card__label">Заработано всего</span>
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
          <span className="expert-kpi-card__label">Активных учеников</span>
          <strong className="expert-kpi-card__value">{studentsCount}</strong>
        </div>
      </div>

      <div className="expert-tabs" role="tablist">
        {(
          [
            { key: 'all', label: 'Все' },
            { key: 'scheduled', label: 'Запланированные' },
            { key: 'completed', label: 'Завершённые' },
            { key: 'cancelled', label: 'Отменённые' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={filter === tab.key}
            className={`expert-tab ${filter === tab.key ? 'is-active' : ''}`}
            onClick={() => setFilter(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="expert-alert expert-alert--error" role="alert">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="expert-card">
          <p className="expert-card__muted">Загружаем уроки...</p>
        </div>
      ) : visibleLessons.length === 0 ? (
        <div className="expert-card">
          <p className="expert-card__muted">
            В выбранной категории пока нет уроков.
          </p>
        </div>
      ) : (
        <div className="expert-list">
          {visibleLessons.map((lesson) => {
            const statusClass =
              lesson.status === 'scheduled'
                ? 'is-scheduled'
                : lesson.status === 'completed'
                  ? 'is-completed'
                  : lesson.status.startsWith('cancelled')
                    ? 'is-cancelled'
                    : ''
            const opensAtMs = new Date(lesson.join_opens_at).getTime()
            const endWindowMs = new Date(lesson.end_at).getTime() + 10 * 60_000
            const canJoinNow =
              lesson.can_join ||
              ((lesson.status === 'scheduled' ||
                lesson.status === 'in_progress') &&
                nowMs >= opensAtMs &&
                nowMs <= endWindowMs)
            const minutesLeft = Math.max(
              1,
              Math.ceil((opensAtMs - nowMs) / 60_000),
            )

            return (
              <article key={lesson.id} className="expert-row">
                <div className="expert-row__main">
                  <div className="expert-row__title">
                    {lesson.student.display_name} · Индивидуальный урок
                  </div>
                  <div className="expert-row__meta">
                    {formatDateTimeInTz(lesson.start_at, timezone)} ({timezone})
                  </div>
                </div>

                <div className="expert-row__actions">
                  <span className={`expert-status-pill ${statusClass}`}>
                    {LESSON_STATUS_LABELS[lesson.status] ?? lesson.status}
                  </span>

                  {canJoinNow ? (
                    <Link
                      to={`/lesson/${lesson.id}`}
                      className="expert-btn expert-btn--primary"
                    >
                      Войти в урок
                    </Link>
                  ) : (
                    lesson.status === 'scheduled' &&
                    nowMs < opensAtMs && (
                      <span className="expert-card__muted">
                        Через {minutesLeft} мин
                      </span>
                    )
                  )}

                  {lesson.status === 'scheduled' && (
                    <button
                      type="button"
                      className="expert-btn expert-btn--danger"
                      onClick={() => {
                        setCancellingId(lesson.id)
                        setCancelReason('')
                      }}
                    >
                      Отменить
                    </button>
                  )}
                </div>

                {cancellingId === lesson.id && (
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      gap: 8,
                      flexWrap: 'wrap',
                      marginTop: 8,
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Причина отмены..."
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 200,
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--app-border-strong)',
                        backgroundColor: 'var(--app-surface)',
                        color: 'var(--app-text)',
                      }}
                    />
                    <button
                      type="button"
                      className="expert-btn expert-btn--danger"
                      disabled={!cancelReason.trim() || isCancelling}
                      onClick={() => void handleConfirmCancel(lesson.id)}
                    >
                      Подтвердить отмену
                    </button>
                    <button
                      type="button"
                      className="expert-btn expert-btn--secondary"
                      onClick={() => setCancellingId(null)}
                    >
                      Закрыть
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
