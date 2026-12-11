import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { formatApiError } from '../../api/errorMessages'
import { createStudentReview, getLessonById } from '../../api/lessons'
import type { LessonItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import { useLessonRecorder } from './useLessonRecorder'
import { useWebRtcRoom } from './useWebRtcRoom'
import './LessonRoomPage.scss'

export function LessonRoomPage() {
  const { lessonId = '' } = useParams<{ lessonId: string }>()
  const { user, isLoading: authLoading } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [lesson, setLesson] = useState<LessonItem | null>(null)
  const [lessonError, setLessonError] = useState<string | null>(null)

  const [reviewRating, setReviewRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewSent, setReviewSent] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [isSendingReview, setIsSendingReview] = useState(false)

  const room = useWebRtcRoom(lessonId)
  const recorder = useLessonRecorder()

  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (!lessonId || !user) return
    let cancelled = false
    void getLessonById(lessonId)
      .then((res) => {
        if (!cancelled) setLesson(res)
      })
      .catch((err) => {
        if (!cancelled) setLessonError(formatApiError(err))
      })
    return () => {
      cancelled = true
    }
  }, [lessonId, user])

  useEffect(() => {
    if (localVideoRef.current && room.localStream) {
      localVideoRef.current.srcObject = room.localStream
    }
  }, [room.localStream, room.phase])

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = room.remoteStream
    }
  }, [room.remoteStream, room.phase])

  if (authLoading) {
    return <div className="lesson-room__loading">Подготовка комнаты...</div>
  }

  if (!user) {
    return <Navigate to="/Usergate?mode=login" replace />
  }

  const backPath = user.role === 'expert' ? '/expert/lessons' : '/student/lessons'
  const peerName =
    user.role === 'expert'
      ? lesson?.student.display_name || 'Ученик'
      : lesson?.expert.display_name || 'Эксперт'

  const handleLeave = () => {
    if (recorder.isRecording) {
      recorder.stopRecording()
    }
    room.leaveRoom()
  }

  const handleToggleRecord = () => {
    if (user.role !== 'student') return
    if (recorder.isRecording) {
      recorder.stopRecording()
    } else {
      void recorder.startRecording({
        lessonId,
        studentId: user.id,
        isMinor: Boolean(user.is_minor),
        expertName: peerName,
        localStream: room.localStream,
        remoteStream: room.remoteStream,
        onNotifyState: (on) => room.sendSignal({ type: 'recording-state', on }),
      })
    }
  }

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!lessonId || isSendingReview) return
    setIsSendingReview(true)
    setReviewError(null)
    try {
      await createStudentReview({
        lesson_id: lessonId,
        rating: reviewRating,
        text: reviewText.trim() || undefined,
      })
      setReviewSent(true)
    } catch (err) {
      setReviewError(formatApiError(err))
    } finally {
      setIsSendingReview(false)
    }
  }

  return (
    <div className="lesson-room">
      <header className="lesson-room__topbar">
        <div className="lesson-room__brand">
          <span>Profortis</span>
          <span className="lesson-room__peer">
            Урок: <strong>{peerName}</strong>
            {lesson && ` · ${formatDateTimeInTz(lesson.start_at, timezone)}`}
          </span>
        </div>

        <div className="lesson-room__badges">
          {(recorder.isRecording || room.peerRecording) && (
            <span className="lesson-room__rec-badge">● Идёт запись</span>
          )}
          {room.endingSecondsLeft !== null && (
            <span className="lesson-room__warn-badge">
              До конца ~{Math.ceil(room.endingSecondsLeft / 60)} мин
            </span>
          )}
          <Link to={backPath} className="lesson-room__exit-link">
            В кабинет
          </Link>
        </div>
      </header>

      {(lessonError || room.roomError || recorder.recordingError) && (
        <div className="lesson-room__alert" role="alert">
          {lessonError || room.roomError || recorder.recordingError}
        </div>
      )}

      {room.phase === 'precheck' && (
        <main className="lesson-room__precheck">
          <div className="lesson-room__preview-card">
            <div className="lesson-room__video-wrap">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="lesson-room__video"
              />
            </div>

            <div className="lesson-room__precheck-controls">
              <button
                type="button"
                className={`lesson-room__ctrl-btn ${!room.micEnabled ? 'is-off' : ''}`}
                onClick={room.toggleMic}
              >
                {room.micEnabled ? 'Микрофон вкл' : 'Микрофон выкл'}
              </button>
              <button
                type="button"
                className={`lesson-room__ctrl-btn ${!room.camEnabled ? 'is-off' : ''}`}
                onClick={room.toggleCam}
              >
                {room.camEnabled ? 'Камера вкл' : 'Камера выкл'}
              </button>
            </div>
          </div>

          <div className="lesson-room__setup-card">
            <h1>Проверка перед уроком</h1>
            <p>
              Проверьте камеру и звук перед подключением к собеседнику{' '}
              <strong>{peerName}</strong>.
            </p>

            {room.mediaError && (
              <div className="lesson-room__alert" role="alert">
                {room.mediaError}
              </div>
            )}

            <div className="lesson-room__meter">
              <span>Уровень микрофона</span>
              <div className="lesson-room__meter-track">
                <div
                  className="lesson-room__meter-fill"
                  style={{ width: `${room.micLevel}%` }}
                />
              </div>
            </div>

            {room.cameras.length > 0 && (
              <label className="lesson-room__field">
                <span>Камера</span>
                <select
                  value={room.selectedCameraId}
                  onChange={(e) => {
                    room.setSelectedCameraId(e.target.value)
                    void room.startLocalPreview(
                      e.target.value,
                      room.selectedMicId || undefined,
                    )
                  }}
                >
                  {room.cameras.map((cam) => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {room.mics.length > 0 && (
              <label className="lesson-room__field">
                <span>Микрофон</span>
                <select
                  value={room.selectedMicId}
                  onChange={(e) => {
                    room.setSelectedMicId(e.target.value)
                    void room.startLocalPreview(
                      room.selectedCameraId || undefined,
                      e.target.value,
                    )
                  }}
                >
                  {room.mics.map((mic) => (
                    <option key={mic.deviceId} value={mic.deviceId}>
                      {mic.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="lesson-room__setup-actions">
              <Link to={backPath} className="lesson-room__btn-secondary">
                Назад
              </Link>
              <button
                type="button"
                className="lesson-room__btn-primary"
                disabled={room.isJoining}
                onClick={() => void room.joinRoom()}
              >
                {room.isJoining ? 'Подключаемся...' : 'Войти в урок'}
              </button>
            </div>
          </div>
        </main>
      )}

      {room.phase === 'in_call' && (
        <main className="lesson-room__stage">
          {room.weakConnection && (
            <div className="lesson-room__weak-banner">
              <span>Слабая связь — можно отключить видео для стабильности.</span>
              <button type="button" onClick={room.switchToAudioOnly}>
                Только звук
              </button>
            </div>
          )}

          <div className="lesson-room__remote-wrap">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="lesson-room__remote-video"
            />
            {(!room.peerPresent || room.connectionState !== 'connected') && (
              <div className="lesson-room__waiting">
                {room.peerPresent
                  ? 'Устанавливаем защищённое соединение...'
                  : `Ожидаем подключения: ${peerName}`}
              </div>
            )}
            {room.peerPresent &&
              room.connectionState === 'connected' &&
              !room.peerMedia.video && (
                <div className="lesson-room__waiting">
                  {peerName} отключил камеру
                </div>
              )}

            <div className="lesson-room__pip">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="lesson-room__pip-video"
              />
            </div>
          </div>

          <div className="lesson-room__dock">
            <button
              type="button"
              className={`lesson-room__ctrl-btn ${!room.micEnabled ? 'is-off' : ''}`}
              onClick={room.toggleMic}
            >
              {room.micEnabled ? 'Микрофон' : 'Микрофон выкл'}
            </button>
            <button
              type="button"
              className={`lesson-room__ctrl-btn ${!room.camEnabled ? 'is-off' : ''}`}
              onClick={room.toggleCam}
            >
              {room.camEnabled ? 'Камера' : 'Камера выкл'}
            </button>
            <button
              type="button"
              className={`lesson-room__ctrl-btn ${room.isScreenSharing ? 'is-active' : ''}`}
              onClick={() => void room.toggleScreenShare()}
            >
              {room.isScreenSharing ? 'Остановить экран' : 'Показать экран'}
            </button>
            {user.role === 'student' && (
              <button
                type="button"
                className={`lesson-room__ctrl-btn ${recorder.isRecording ? 'is-recording' : ''}`}
                onClick={handleToggleRecord}
              >
                {recorder.isRecording ? 'Остановить запись' : 'Записать урок'}
              </button>
            )}
            <button
              type="button"
              className="lesson-room__ctrl-btn is-hangup"
              onClick={handleLeave}
            >
              Завершить
            </button>
          </div>
        </main>
      )}

      {room.phase === 'zoom' && (
        <main className="lesson-room__center-card">
          <h1>Урок проходит в Zoom</h1>
          <p>
            Для этого урока выбран резервный режим Zoom. Запись урока на
            платформе в этом режиме не ведётся.
          </p>
          {room.zoomUrl && (
            <a
              href={room.zoomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="lesson-room__btn-primary"
            >
              Перейти в Zoom
            </a>
          )}
          <Link to={backPath} className="lesson-room__btn-secondary">
            Вернуться в кабинет
          </Link>
        </main>
      )}

      {room.phase === 'ended' && (
        <main className="lesson-room__center-card">
          <h1>Урок завершён</h1>
          <p>Соединение закрыто, камера и микрофон отключены.</p>

          {user.role === 'student' && !reviewSent && (
            <form className="lesson-room__review" onSubmit={handleReviewSubmit}>
              <h2>Оцените консультацию</h2>
              <div className="lesson-room__stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`lesson-room__star ${reviewRating >= star ? 'is-on' : ''}`}
                    onClick={() => setReviewRating(star)}
                  >
                    ★
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                placeholder="Короткий отзыв об эксперте (необязательно)"
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
              />
              {reviewError && (
                <div className="lesson-room__alert">{reviewError}</div>
              )}
              <button
                type="submit"
                className="lesson-room__btn-primary"
                disabled={isSendingReview}
              >
                {isSendingReview ? 'Отправляем...' : 'Отправить отзыв'}
              </button>
            </form>
          )}

          {reviewSent && (
            <p style={{ color: '#4ade80' }}>Спасибо! Ваш отзыв сохранён.</p>
          )}

          <div className="lesson-room__setup-actions">
            {user.role === 'student' && (
              <Link
                to="/student/recordings"
                className="lesson-room__btn-secondary"
              >
                Мои записи
              </Link>
            )}
            <Link to={backPath} className="lesson-room__btn-primary">
              Вернуться в кабинет
            </Link>
          </div>
        </main>
      )}
    </div>
  )
}
