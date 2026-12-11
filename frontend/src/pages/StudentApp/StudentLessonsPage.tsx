import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getStudentLessons } from '../../api/catalog'
import { formatApiError } from '../../api/errorMessages'
import { cancelLesson, createStudentReview } from '../../api/lessons'
import type { LessonItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'

type LessonTab = 'upcoming' | 'completed' | 'cancelled'

export function StudentLessonsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [lessons, setLessons] = useState<LessonItem[]>([])
  const [tab, setTab] = useState<LessonTab>('upcoming')
  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedNonce, setLoadedNonce] = useState(-1)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)

  const [reviewLessonId, setReviewLessonId] = useState<string | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [isReviewing, setIsReviewing] = useState(false)
  const [reviewedIds, setReviewedIds] = useState<string[]>([])

  const isLoading = loadedNonce !== reloadNonce

  useEffect(() => {
    let cancelled = false
    void getStudentLessons()
      .then((res) => {
        if (cancelled) return
        setLessons(res.items)
        setErrorMsg(null)
        setLoadedNonce(reloadNonce)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(formatApiError(err))
        setLoadedNonce(reloadNonce)
      })
    return () => {
      cancelled = true
    }
  }, [reloadNonce])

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

  const filteredLessons = lessons.filter((l) => {
    if (tab === 'upcoming') {
      return l.status === 'scheduled' || l.status === 'in_progress'
    }
    if (tab === 'completed') {
      return l.status === 'completed'
    }
    return l.status.startsWith('cancelled') || l.status.startsWith('no_show')
  })

  const handleConfirmCancel = async (lessonId: string) => {
    if (!cancelReason.trim() || isCancelling) return
    setIsCancelling(true)
    setErrorMsg(null)
    try {
      await cancelLesson(lessonId, cancelReason.trim())
      setCancellingId(null)
      setCancelReason('')
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsCancelling(false)
    }
  }

  const handleSendReview = async (lessonId: string) => {
    if (isReviewing) return
    setIsReviewing(true)
    setErrorMsg(null)
    try {
      await createStudentReview({
        lesson_id: lessonId,
        rating: reviewRating,
        text: reviewText.trim() || undefined,
      })
      setReviewedIds((prev) => [...prev, lessonId])
      setReviewLessonId(null)
      setReviewText('')
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsReviewing(false)
    }
  }

  return (
    <section style={{ maxWidth: 960, display: 'grid', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: 28, margin: 0 }}>Мои уроки</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--app-text-muted)', fontSize: 14 }}>
            Вход в видеокомнату открывается за 10 минут до начала занятия.
          </p>
        </div>
        <Link
          to="/student/catalog"
          style={{
            padding: '10px 18px',
            borderRadius: 10,
            backgroundColor: 'var(--color-accent-primary)',
            color: '#ffffff',
            fontWeight: 600,
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          Найти эксперта
        </Link>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            { key: 'upcoming', label: 'Предстоящие' },
            { key: 'completed', label: 'Завершённые' },
            { key: 'cancelled', label: 'Отменённые' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            style={{
              height: 36,
              padding: '0 14px',
              borderRadius: 999,
              border: '1px solid var(--app-border-strong)',
              backgroundColor:
                tab === item.key
                  ? 'var(--app-control-active-bg)'
                  : 'var(--app-surface)',
              color:
                tab === item.key
                  ? 'var(--app-control-active-text)'
                  : 'var(--app-text-secondary)',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            backgroundColor: 'var(--app-danger-bg)',
            border: '1px solid var(--app-danger-border)',
            color: 'var(--app-danger-text)',
            fontSize: 13,
          }}
        >
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <p style={{ color: 'var(--app-text-muted)' }}>Загружаем расписание...</p>
      ) : filteredLessons.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            borderRadius: 16,
            padding: 28,
          }}
        >
          <p style={{ color: 'var(--app-text-muted)', marginBottom: 12 }}>
            В этом разделе пока нет уроков.
          </p>
          <Link to="/student/catalog" style={{ color: 'var(--color-accent-primary)', fontWeight: 600 }}>
            Перейти в каталог экспертов →
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filteredLessons.map((lesson) => {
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
              <article
                key={lesson.id}
                style={{
                  backgroundColor: 'var(--app-surface)',
                  border: '1px solid var(--app-border)',
                  borderRadius: 14,
                  padding: 18,
                  display: 'grid',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                      {lesson.expert.display_name} · Индивидуальный урок
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--app-text-secondary)' }}>
                      {formatDateTimeInTz(lesson.start_at, timezone)} ({timezone})
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {canJoinNow ? (
                      <Link
                        to={`/lesson/${lesson.id}`}
                        style={{
                          padding: '9px 16px',
                          borderRadius: 10,
                          backgroundColor: '#fd4b4b',
                          color: '#ffffff',
                          fontWeight: 600,
                          fontSize: 13,
                          textDecoration: 'none',
                        }}
                      >
                        Войти в урок
                      </Link>
                    ) : (
                      lesson.status === 'scheduled' &&
                      nowMs < opensAtMs && (
                        <span style={{ fontSize: 12, color: 'var(--app-text-muted)' }}>
                          Вход откроется через {minutesLeft} мин
                        </span>
                      )
                    )}

                    {lesson.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingId(lesson.id)
                          setCancelReason('')
                        }}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid var(--app-danger-border)',
                          backgroundColor: 'var(--app-danger-bg)',
                          color: 'var(--app-danger-text)',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Отменить
                      </button>
                    )}

                    {lesson.status === 'completed' &&
                      !reviewedIds.includes(lesson.id) && (
                        <button
                          type="button"
                          onClick={() => setReviewLessonId(lesson.id)}
                          style={{
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: '1px solid var(--app-border-strong)',
                            backgroundColor: 'var(--app-surface-subtle)',
                            color: 'var(--app-text)',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Оставить отзыв
                        </button>
                      )}
                  </div>
                </div>

                {cancellingId === lesson.id && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
                      disabled={!cancelReason.trim() || isCancelling}
                      onClick={() => void handleConfirmCancel(lesson.id)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 8,
                        border: 'none',
                        backgroundColor: '#b91c1c',
                        color: '#ffffff',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Подтвердить
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancellingId(null)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--app-border-strong)',
                        backgroundColor: 'var(--app-surface)',
                        color: 'var(--app-text)',
                        cursor: 'pointer',
                      }}
                    >
                      Закрыть
                    </button>
                  </div>
                )}

                {reviewLessonId === lesson.id && (
                  <div style={{ display: 'grid', gap: 8, paddingTop: 8, borderTop: '1px solid var(--app-border)' }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          style={{
                            background: 'none',
                            border: 'none',
                            fontSize: 22,
                            color: reviewRating >= star ? '#f59e0b' : '#d1d5db',
                            cursor: 'pointer',
                          }}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Ваш отзыв (необязательно)"
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--app-border-strong)',
                        backgroundColor: 'var(--app-surface)',
                        color: 'var(--app-text)',
                        fontFamily: 'inherit',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        disabled={isReviewing}
                        onClick={() => void handleSendReview(lesson.id)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: 8,
                          border: 'none',
                          backgroundColor: '#fd4b4b',
                          color: '#ffffff',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Отправить
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewLessonId(null)}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid var(--app-border-strong)',
                          backgroundColor: 'var(--app-surface)',
                          color: 'var(--app-text)',
                          cursor: 'pointer',
                        }}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
