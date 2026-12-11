import { useEffect, useState } from 'react'
import { formatApiError } from '../../api/errorMessages'
import {
  getMyExpertStudentDetail,
  getMyExpertStudents,
} from '../../api/expertApp'
import type {
  ExpertStudentDetailItem,
  ExpertStudentItem,
} from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import { EDUCATION_STAGE_LABELS, LESSON_STATUS_LABELS } from './expertData'

export function ExpertStudentsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [students, setStudents] = useState<ExpertStudentItem[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<ExpertStudentDetailItem | null>(null)
  const [loadedDetailId, setLoadedDetailId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void getMyExpertStudents()
      .then((res) => {
        if (cancelled) return
        setStudents(res.items)
        setSelectedId((prev) => prev || res.items[0]?.id || null)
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

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    void getMyExpertStudentDetail(selectedId)
      .then((res) => {
        if (cancelled) return
        setDetail(res)
        setLoadedDetailId(selectedId)
      })
      .catch(() => {
        if (cancelled) return
        setLoadedDetailId(selectedId)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId])

  const isDetailLoading = Boolean(selectedId) && loadedDetailId !== selectedId

  return (
    <div className="expert-page">
      <header className="expert-page__header">
        <div>
          <h1>Ученики</h1>
          <p>
            Список студентов, их ступень обучения, подписки и история занятий.
          </p>
        </div>
      </header>

      {errorMsg && (
        <div className="expert-alert expert-alert--error" role="alert">
          {errorMsg}
        </div>
      )}

      {!isLoaded ? (
        <div className="expert-card">
          <p className="expert-card__muted">Загружаем учеников...</p>
        </div>
      ) : students.length === 0 ? (
        <div className="expert-card">
          <p className="expert-card__muted">
            У вас пока нет учеников с записями или подписками.
          </p>
        </div>
      ) : (
        <div className="expert-split">
          <div className="expert-list">
            {students.map((st) => (
              <button
                key={st.id}
                type="button"
                className={`expert-student-btn ${selectedId === st.id ? 'is-selected' : ''}`}
                onClick={() => setSelectedId(st.id)}
              >
                <span className="expert-row__title">{st.display_name}</span>
                <span className="expert-row__meta">
                  {EDUCATION_STAGE_LABELS[st.education_stage]} · {st.grade_or_year}
                </span>
              </button>
            ))}
          </div>

          <section className="expert-card">
            {isDetailLoading || !detail ? (
              <p className="expert-card__muted">Загружаем карточку...</p>
            ) : (
              <>
                <h2 className="expert-card__title">{detail.display_name}</h2>
                <p className="expert-card__muted">
                  {EDUCATION_STAGE_LABELS[detail.education_stage]} ·{' '}
                  {detail.grade_or_year}
                </p>

                {detail.subscription && (
                  <div className="expert-weekday">
                    <strong>Подписка: {detail.subscription.plan.name}</strong>
                    <span className="expert-row__meta">
                      Осталось уроков: {detail.subscription.lessons_remaining}{' '}
                      из {detail.subscription.lessons_total}
                    </span>
                  </div>
                )}

                <h3 style={{ margin: '8px 0 0', fontSize: 15 }}>
                  История уроков ({detail.lessons.length})
                </h3>
                {detail.lessons.length === 0 ? (
                  <p className="expert-card__muted">Уроков пока нет.</p>
                ) : (
                  <div className="expert-list">
                    {detail.lessons.map((lesson) => (
                      <div key={lesson.id} className="expert-row">
                        <div className="expert-row__main">
                          <span className="expert-row__title">
                            {formatDateTimeInTz(lesson.start_at, timezone)}
                          </span>
                          <span className="expert-row__meta">
                            {LESSON_STATUS_LABELS[lesson.status] ??
                              lesson.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
