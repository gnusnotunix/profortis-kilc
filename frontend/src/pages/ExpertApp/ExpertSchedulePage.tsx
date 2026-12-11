import { useEffect, useState, type FormEvent } from 'react'
import { formatApiError } from '../../api/errorMessages'
import {
  createAvailabilityException,
  deleteAvailabilityException,
  getMyAvailability,
  replaceMyAvailability,
} from '../../api/expertApp'
import type {
  AvailabilityExceptionItem,
  AvailabilityRuleItem,
} from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import { WEEKDAYS } from './expertData'

export function ExpertSchedulePage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [rules, setRules] = useState<AvailabilityRuleItem[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [excKind, setExcKind] = useState<'time_off' | 'extra_slot'>('time_off')
  const [excStart, setExcStart] = useState('')
  const [excEnd, setExcEnd] = useState('')
  const [exceptions, setExceptions] = useState<AvailabilityExceptionItem[]>([])
  const [isAddingExc, setIsAddingExc] = useState(false)

  useEffect(() => {
    let cancelled = false
    void getMyAvailability()
      .then((res) => {
        if (cancelled) return
        setRules(
          res.rules.map((r) => ({
            weekday: r.weekday,
            start_time: r.start_time.slice(0, 5),
            end_time: r.end_time.slice(0, 5),
          })),
        )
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

  const addInterval = (weekday: number) => {
    setRules((prev) => [
      ...prev,
      { weekday, start_time: '10:00', end_time: '18:00' },
    ])
  }

  const updateInterval = (
    index: number,
    field: 'start_time' | 'end_time',
    value: string,
  ) => {
    setRules((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    )
  }

  const removeInterval = (index: number) => {
    setRules((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleSaveRules = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    for (const r of rules) {
      if (r.end_time <= r.start_time) {
        setErrorMsg('Время окончания интервала должно быть позже начала.')
        return
      }
    }
    setIsSaving(true)
    try {
      await replaceMyAvailability(rules)
      setSuccessMsg('Еженедельное расписание сохранено.')
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddException = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    if (!excStart || !excEnd) return

    const startDate = new Date(excStart)
    const endDate = new Date(excEnd)
    if (endDate <= startDate) {
      setErrorMsg('Время окончания исключения должно быть позже начала.')
      return
    }

    setIsAddingExc(true)
    try {
      const created = await createAvailabilityException({
        kind: excKind,
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
      })
      setExceptions((prev) => [created, ...prev])
      setExcStart('')
      setExcEnd('')
      setSuccessMsg('Исключение добавлено.')
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsAddingExc(false)
    }
  }

  const handleDeleteException = async (id: string) => {
    setErrorMsg(null)
    try {
      await deleteAvailabilityException(id)
      setExceptions((prev) => prev.filter((item) => item.id !== id))
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  return (
    <div className="expert-page">
      <header className="expert-page__header">
        <div>
          <h1>Расписание</h1>
          <p>
            Настройте регулярные рабочие часы по дням недели и разовые
            исключения.
          </p>
        </div>
      </header>

      {errorMsg && (
        <div className="expert-alert expert-alert--error" role="alert">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="expert-alert expert-alert--success">{successMsg}</div>
      )}

      <section className="expert-card">
        <div className="expert-weekday__head">
          <h2 className="expert-card__title">Еженедельные интервалы</h2>
          <button
            type="button"
            className="expert-btn expert-btn--primary"
            disabled={!isLoaded || isSaving}
            onClick={() => void handleSaveRules()}
          >
            {isSaving ? 'Сохраняем...' : 'Сохранить расписание'}
          </button>
        </div>

        {!isLoaded ? (
          <p className="expert-card__muted">Загружаем расписание...</p>
        ) : (
          <div className="expert-list">
            {WEEKDAYS.map((day) => {
              const dayIntervals = rules
                .map((r, index) => ({ ...r, index }))
                .filter((r) => r.weekday === day.value)

              return (
                <div key={day.value} className="expert-weekday">
                  <div className="expert-weekday__head">
                    <strong>{day.full}</strong>
                    <button
                      type="button"
                      className="expert-btn expert-btn--secondary"
                      onClick={() => addInterval(day.value)}
                    >
                      + Добавить интервал
                    </button>
                  </div>

                  {dayIntervals.length === 0 ? (
                    <span className="expert-card__muted">Выходной</span>
                  ) : (
                    <div className="expert-weekday__intervals">
                      {dayIntervals.map((interval) => (
                        <div
                          key={interval.index}
                          className="expert-weekday__interval"
                        >
                          <input
                            type="time"
                            value={interval.start_time}
                            onChange={(e) =>
                              updateInterval(
                                interval.index,
                                'start_time',
                                e.target.value,
                              )
                            }
                          />
                          <span>—</span>
                          <input
                            type="time"
                            value={interval.end_time}
                            onChange={(e) =>
                              updateInterval(
                                interval.index,
                                'end_time',
                                e.target.value,
                              )
                            }
                          />
                          <button
                            type="button"
                            className="expert-btn expert-btn--danger"
                            onClick={() => removeInterval(interval.index)}
                          >
                            Удалить
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="expert-card">
        <h2 className="expert-card__title">Исключения и разовые слоты</h2>
        <form className="expert-list" onSubmit={handleAddException}>
          <div className="expert-row-2">
            <label className="expert-field">
              <span>Тип</span>
              <select
                value={excKind}
                onChange={(e) =>
                  setExcKind(e.target.value as 'time_off' | 'extra_slot')
                }
              >
                <option value="time_off">Выходной / недоступен</option>
                <option value="extra_slot">Дополнительный слот</option>
              </select>
            </label>
            <div className="expert-row-2">
              <label className="expert-field">
                <span>Начало</span>
                <input
                  type="datetime-local"
                  required
                  value={excStart}
                  onChange={(e) => setExcStart(e.target.value)}
                />
              </label>
              <label className="expert-field">
                <span>Конец</span>
                <input
                  type="datetime-local"
                  required
                  value={excEnd}
                  onChange={(e) => setExcEnd(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div>
            <button
              type="submit"
              className="expert-btn expert-btn--secondary"
              disabled={isAddingExc}
            >
              {isAddingExc ? 'Добавляем...' : 'Добавить исключение'}
            </button>
          </div>
        </form>

        {exceptions.length > 0 && (
          <div className="expert-list">
            {exceptions.map((exc) => (
              <div key={exc.id} className="expert-row">
                <div className="expert-row__main">
                  <div className="expert-row__title">
                    {exc.kind === 'time_off'
                      ? 'Выходной / недоступен'
                      : 'Дополнительный слот'}
                  </div>
                  <div className="expert-row__meta">
                    {formatDateTimeInTz(exc.start_at, timezone)} —{' '}
                    {formatDateTimeInTz(exc.end_at, timezone)}
                  </div>
                </div>
                <button
                  type="button"
                  className="expert-btn expert-btn--danger"
                  onClick={() => void handleDeleteException(exc.id)}
                >
                  Удалить
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
