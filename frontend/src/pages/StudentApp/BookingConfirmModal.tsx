import { useState } from 'react'
import { useNavigate } from 'react-router'
import { createStudentLesson } from '../../api/catalog'
import { getApiErrorMessage } from '../../api/errorMessages'
import { getStudentSubscriptions } from '../../api/studentProfile'
import { ApiError } from '../../api/types'
import { formatDateTimeInTz, generateIdempotencyKey } from '../../utils/format'
import { BOOKING_MODAL_COPY } from './studentData'

interface BookingConfirmModalProps {
  expertId: string
  expertName: string
  slotStartAt: string
  timeZone: string
  onClose: () => void
  onSlotsStale: () => void
}

export function BookingConfirmModal({
  expertId,
  expertName,
  slotStartAt,
  timeZone,
  onClose,
  onSlotsStale,
}: BookingConfirmModalProps) {
  const navigate = useNavigate()
  // Idempotency-Key создаётся один раз при открытии экрана подтверждения
  const [idempotencyKey] = useState(() => generateIdempotencyKey())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [booked, setBooked] = useState(false)

  const handleConfirm = async () => {
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      let activeSubId: string | undefined
      try {
        const subs = await getStudentSubscriptions()
        const active = subs.items.find(
          (s) =>
            s.expert.id === expertId &&
            s.status === 'active' &&
            s.lessons_remaining > 0,
        )
        if (active) activeSubId = active.id
      } catch {
        // Если подписок нет, пробуем intro
      }

      await createStudentLesson(
        {
          expert_id: expertId,
          start_at: slotStartAt,
          kind: activeSubId ? 'regular' : 'intro',
          subscription_id: activeSubId,
        },
        idempotencyKey,
      )
      setBooked(true)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'slot_unavailable') {
          onSlotsStale()
        }
        setErrorMsg(getApiErrorMessage(err.code, err.message))
      } else {
        setErrorMsg('Не удалось создать запись. Попробуйте ещё раз.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="booking-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose()
      }}
    >
      <div
        className="booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
      >
        {booked ? (
          <>
            <h2 id="booking-modal-title" className="booking-modal__title">
              {BOOKING_MODAL_COPY.successTitle}
            </h2>
            <p className="booking-modal__text">
              {BOOKING_MODAL_COPY.successText}
            </p>
            <div className="booking-modal__summary">
              <div>
                <span>{BOOKING_MODAL_COPY.expertLabel}</span>
                <strong>{expertName}</strong>
              </div>
              <div>
                <span>{BOOKING_MODAL_COPY.dateTimeLabel}</span>
                <strong>{formatDateTimeInTz(slotStartAt, timeZone)}</strong>
              </div>
            </div>
            <div className="booking-modal__actions">
              <button
                type="button"
                className="booking-modal__btn booking-modal__btn--secondary"
                onClick={onClose}
              >
                {BOOKING_MODAL_COPY.close}
              </button>
              <button
                type="button"
                className="booking-modal__btn booking-modal__btn--primary"
                onClick={() => navigate('/student/lessons')}
              >
                {BOOKING_MODAL_COPY.toLessons}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id="booking-modal-title" className="booking-modal__title">
              {BOOKING_MODAL_COPY.title}
            </h2>

            <div className="booking-modal__summary">
              <div>
                <span>{BOOKING_MODAL_COPY.lessonKindLabel}</span>
                <strong>{BOOKING_MODAL_COPY.lessonKindValue}</strong>
              </div>
              <div>
                <span>{BOOKING_MODAL_COPY.expertLabel}</span>
                <strong>{expertName}</strong>
              </div>
              <div>
                <span>{BOOKING_MODAL_COPY.dateTimeLabel}</span>
                <strong>
                  {formatDateTimeInTz(slotStartAt, timeZone)} ({timeZone})
                </strong>
              </div>
            </div>

            <p className="booking-modal__note">
              {BOOKING_MODAL_COPY.privacyNote}
            </p>

            {errorMsg && (
              <div className="booking-modal__error" role="alert">
                {errorMsg}
              </div>
            )}

            <div className="booking-modal__actions">
              <button
                type="button"
                className="booking-modal__btn booking-modal__btn--secondary"
                disabled={isSubmitting}
                onClick={onClose}
              >
                {BOOKING_MODAL_COPY.cancel}
              </button>
              <button
                type="button"
                className="booking-modal__btn booking-modal__btn--primary"
                disabled={isSubmitting}
                onClick={handleConfirm}
              >
                {isSubmitting
                  ? BOOKING_MODAL_COPY.submitting
                  : BOOKING_MODAL_COPY.confirm}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
