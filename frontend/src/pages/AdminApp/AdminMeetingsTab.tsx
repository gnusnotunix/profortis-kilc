import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  createAdminLesson,
  deleteAdminLesson,
  getAdminLessons,
  getAdminUsers,
  updateAdminLesson,
  type AdminLessonItem,
  type AdminUserItem,
} from '../../api/admin'
import { formatApiError } from '../../api/errorMessages'
import type { LessonStatus } from '../../api/types'
import { formatDateTimeInTz } from '../../utils/format'

export function AdminMeetingsTab() {
  const [lessons, setLessons] = useState<AdminLessonItem[]>([])
  const [students, setStudents] = useState<AdminUserItem[]>([])
  const [experts, setExperts] = useState<AdminUserItem[]>([])

  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [selectedExpertId, setSelectedExpertId] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('45')
  const [customStartAt, setCustomStartAt] = useState('')
  const [videoMode, setVideoMode] = useState<'platform' | 'zoom'>('platform')

  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedNonce, setLoadedNonce] = useState(-1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [createdLessonId, setCreatedLessonId] = useState<string | null>(null)

  const isLoading = loadedNonce !== reloadNonce

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      getAdminLessons(),
      getAdminUsers({ role: 'student' }),
      getAdminUsers({ role: 'expert' }),
    ])
      .then(([lessonsRes, studentsRes, expertsRes]) => {
        if (cancelled) return
        setLessons(lessonsRes)
        setStudents(studentsRes)
        setExperts(expertsRes)
        setSelectedStudentId((prev) => prev || studentsRes[0]?.id || '')
        setSelectedExpertId((prev) => prev || expertsRes[0]?.id || '')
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

  const handleCreate = async (startNow: boolean) => {
    if (!selectedStudentId || !selectedExpertId || isSubmitting) return
    setErrorMsg(null)
    setCreatedLessonId(null)
    if (!startNow && !customStartAt) {
      setErrorMsg('Укажите дату и время или нажмите «Начать прямо сейчас».')
      return
    }

    setIsSubmitting(true)
    try {
      const created = await createAdminLesson({
        student_id: selectedStudentId,
        expert_id: selectedExpertId,
        start_now: startNow,
        start_at: startNow ? undefined : new Date(customStartAt).toISOString(),
        duration_minutes: Number(durationMinutes) || 45,
        kind: 'regular',
        video_mode: videoMode,
      })
      setCreatedLessonId(created.id)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpenNow = async (lessonId: string) => {
    setErrorMsg(null)
    try {
      await updateAdminLesson(lessonId, { start_now: true, duration_minutes: 45 })
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  const handleStatusChange = async (lessonId: string, status: LessonStatus) => {
    setErrorMsg(null)
    try {
      await updateAdminLesson(lessonId, { status })
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  const handleDelete = async (lessonId: string) => {
    setErrorMsg(null)
    try {
      await deleteAdminLesson(lessonId)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  return (
    <div className="admin-section">
      <section className="admin-card">
        <h2>Назначить любую встречу (обход MIN_LEAD и расписания)</h2>

        {errorMsg && (
          <div className="admin-alert admin-alert--error" role="alert">
            {errorMsg}
          </div>
        )}

        {createdLessonId && (
          <div className="admin-alert admin-alert--success">
            Встреча создана! Ссылка на комнату:{' '}
            <Link to={`/lesson/${createdLessonId}`}>
              /lesson/{createdLessonId}
            </Link>
          </div>
        )}

        <div className="admin-row-2">
          <label className="admin-field">
            <span>Студент</span>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.display_name} ({s.email || s.phone || s.id.slice(0, 8)})
                </option>
              ))}
            </select>
          </label>

          <label className="admin-field">
            <span>Эксперт</span>
            <select
              value={selectedExpertId}
              onChange={(e) => setSelectedExpertId(e.target.value)}
            >
              {experts.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.display_name} ({ex.email || ex.phone || ex.id.slice(0, 8)})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="admin-row-2">
          <label className="admin-field">
            <span>Дата и время (если не «прямо сейчас»)</span>
            <input
              type="datetime-local"
              value={customStartAt}
              onChange={(e) => setCustomStartAt(e.target.value)}
            />
          </label>

          <div className="admin-row-2">
            <label className="admin-field">
              <span>Длительность (мин)</span>
              <input
                type="number"
                min={5}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </label>

            <label className="admin-field">
              <span>Видеорежим</span>
              <select
                value={videoMode}
                onChange={(e) =>
                  setVideoMode(e.target.value as 'platform' | 'zoom')
                }
              >
                <option value="platform">platform (WebRTC)</option>
                <option value="zoom">zoom</option>
              </select>
            </label>
          </div>
        </div>

        <div className="admin-actions-row">
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            disabled={isSubmitting || !selectedStudentId || !selectedExpertId}
            onClick={() => void handleCreate(true)}
          >
            Начать прямо сейчас (тест WebRTC)
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            disabled={isSubmitting || !selectedStudentId || !selectedExpertId}
            onClick={() => void handleCreate(false)}
          >
            Назначить на выбранное время
          </button>
        </div>
      </section>

      <section className="admin-card">
        <h2>Все встречи ({lessons.length})</h2>
        {isLoading ? (
          <p>Загружаем встречи...</p>
        ) : lessons.length === 0 ? (
          <p>Встреч пока нет.</p>
        ) : (
          <div className="admin-list">
            {lessons.map((l) => (
              <article key={l.id} className="admin-row">
                <div className="admin-row__top">
                  <div>
                    <div className="admin-row__title">
                      {l.student.display_name} ↔ {l.expert.display_name}
                      {l.can_join && (
                        <span className="admin-pill admin-pill--live">
                          Открыта сейчас
                        </span>
                      )}
                    </div>
                    <div className="admin-row__meta">
                      {formatDateTimeInTz(l.start_at, 'Asia/Almaty')} ·{' '}
                      {l.video_mode}
                    </div>
                  </div>

                  <div className="admin-row__actions">
                    <Link
                      to={`/lesson/${l.id}`}
                      className="admin-btn admin-btn--secondary"
                    >
                      Комната
                    </Link>
                    <button
                      type="button"
                      className="admin-btn admin-btn--primary"
                      onClick={() => void handleOpenNow(l.id)}
                    >
                      Открыть сейчас
                    </button>
                    <select
                      value={l.status}
                      onChange={(e) =>
                        void handleStatusChange(
                          l.id,
                          e.target.value as LessonStatus,
                        )
                      }
                    >
                      <option value="scheduled">scheduled</option>
                      <option value="in_progress">in_progress</option>
                      <option value="completed">completed</option>
                      <option value="cancelled_by_expert">
                        cancelled_by_expert
                      </option>
                      <option value="cancelled_by_student">
                        cancelled_by_student
                      </option>
                    </select>
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      onClick={() => void handleDelete(l.id)}
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
