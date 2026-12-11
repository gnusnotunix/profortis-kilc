import { useEffect, useState, type FormEvent } from 'react'
import {
  cancelAdminSubscription,
  createAdminSubscription,
  getAdminSubscriptions,
  getAdminUsers,
  type AdminSubscriptionItem,
  type AdminUserItem,
} from '../../api/admin'
import { formatApiError } from '../../api/errorMessages'
import type { PlanItem } from '../../api/types'
import { formatDateTimeInTz } from '../../utils/format'

export function AdminSubscriptionsTab({ plans }: { plans: PlanItem[] }) {
  const [subscriptions, setSubscriptions] = useState<AdminSubscriptionItem[]>(
    [],
  )
  const [students, setStudents] = useState<AdminUserItem[]>([])
  const [experts, setExperts] = useState<AdminUserItem[]>([])

  const [studentId, setStudentId] = useState('')
  const [expertId, setExpertId] = useState('')
  const [planId, setPlanId] = useState(plans[0]?.id || '')

  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedNonce, setLoadedNonce] = useState(-1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const isLoading = loadedNonce !== reloadNonce

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      getAdminSubscriptions(),
      getAdminUsers({ role: 'student' }),
      getAdminUsers({ role: 'expert' }),
    ])
      .then(([subsRes, stRes, exRes]) => {
        if (cancelled) return
        setSubscriptions(subsRes)
        setStudents(stRes)
        setExperts(exRes)
        setStudentId((prev) => prev || stRes[0]?.id || '')
        setExpertId((prev) => prev || exRes[0]?.id || '')
        setPlanId((prev) => prev || plans[0]?.id || '')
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
  }, [plans, reloadNonce])

  const handleGrant = async (e: FormEvent) => {
    e.preventDefault()
    if (!studentId || !expertId || !planId || isSubmitting) return
    setErrorMsg(null)
    setSuccessMsg(null)
    setIsSubmitting(true)
    try {
      await createAdminSubscription({
        student_id: studentId,
        expert_id: expertId,
        plan_id: planId,
      })
      setSuccessMsg('Платная подписка выдана студенту.')
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = async (subId: string) => {
    setErrorMsg(null)
    try {
      await cancelAdminSubscription(subId)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  return (
    <div className="admin-section">
      <section className="admin-card">
        <h2>Выдать подписку студенту (без оплаты)</h2>

        {errorMsg && (
          <div className="admin-alert admin-alert--error" role="alert">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="admin-alert admin-alert--success">{successMsg}</div>
        )}

        <form className="admin-form" onSubmit={handleGrant}>
          <div className="admin-row-2">
            <label className="admin-field">
              <span>Студент</span>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field">
              <span>Эксперт</span>
              <select
                value={expertId}
                onChange={(e) => setExpertId(e.target.value)}
              >
                {experts.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.display_name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="admin-field">
            <span>Тарифный план</span>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)}>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.lessons_included} уроков · {p.period_days} дн.)
                </option>
              ))}
            </select>
          </label>

          <div>
            <button
              type="submit"
              className="admin-btn admin-btn--primary"
              disabled={isSubmitting || !studentId || !expertId || !planId}
            >
              {isSubmitting ? 'Выдаём...' : 'Выдать подписку'}
            </button>
          </div>
        </form>
      </section>

      <section className="admin-card">
        <h2>Все подписки ({subscriptions.length})</h2>
        {isLoading ? (
          <p>Загружаем подписки...</p>
        ) : subscriptions.length === 0 ? (
          <p>Подписок пока нет.</p>
        ) : (
          <div className="admin-list">
            {subscriptions.map((sub) => (
              <article key={sub.id} className="admin-row">
                <div className="admin-row__top">
                  <div>
                    <div className="admin-row__title">
                      {sub.student_display_name} → {sub.expert.display_name} ·{' '}
                      {sub.plan.name}
                      <span className="admin-pill">{sub.status}</span>
                    </div>
                    <div className="admin-row__meta">
                      Осталось уроков: {sub.lessons_remaining} из{' '}
                      {sub.lessons_total}
                      {sub.ends_at &&
                        ` · до ${formatDateTimeInTz(sub.ends_at, 'Asia/Almaty')}`}
                    </div>
                  </div>
                  {sub.status === 'active' && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      onClick={() => void handleCancel(sub.id)}
                    >
                      Отменить
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
