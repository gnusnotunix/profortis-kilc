import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getStudentSubscriptions } from '../../api/studentProfile'
import type { SubscriptionItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import { useStudentDemoTariff } from '../../utils/studentAvatar'
import { STUDENT_PROFILE_COPY } from './studentData'

interface StudentTariffPanelProps {
  timezone: string
}

export function StudentTariffPanel({ timezone }: StudentTariffPanelProps) {
  const { user } = useAuth()
  const demoTariff = useStudentDemoTariff(user?.id)
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([])
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)

  const isLoading = Boolean(user?.id) && loadedUserId !== user?.id

  useEffect(() => {
    if (!user?.id) return
    let cancelled = false

    void getStudentSubscriptions()
      .then((res) => {
        if (cancelled) return
        setSubscriptions(res.items)
        setLoadedUserId(user.id)
      })
      .catch(() => {
        if (cancelled) return
        setLoadedUserId(user.id)
      })

    return () => {
      cancelled = true
    }
  }, [user?.id])

  const activeSubscriptions = subscriptions.filter(
    (sub) => sub.status === 'active',
  )
  const hasPaidTariff = activeSubscriptions.length > 0 || Boolean(demoTariff)

  return (
    <div className="profile-tariff">
      <section className="profile-card">
        <h2 className="profile-card__title">
          {STUDENT_PROFILE_COPY.tariffCurrentTitle}
        </h2>

        {isLoading ? (
          <p className="profile-card__muted">Загружаем тарифы...</p>
        ) : activeSubscriptions.length > 0 ? (
          <div className="profile-tariff__active-list">
            {activeSubscriptions.map((sub) => {
              const progressPct =
                sub.lessons_total > 0
                  ? Math.round((sub.lessons_remaining / sub.lessons_total) * 100)
                  : 0
              return (
                <div key={sub.id} className="profile-tariff__active-item">
                  <div className="profile-tariff__active-top">
                    <strong>{sub.plan.name}</strong>
                    <span className="profile-tariff__badge">Активен</span>
                  </div>
                  <div className="profile-tariff__meta">
                    Эксперт: {sub.expert.display_name}
                  </div>
                  <div className="profile-tariff__progress-row">
                    <span>
                      Осталось уроков: {sub.lessons_remaining} из{' '}
                      {sub.lessons_total}
                    </span>
                    {sub.ends_at && (
                      <span>
                        до {formatDateTimeInTz(sub.ends_at, timezone)}
                      </span>
                    )}
                  </div>
                  <div className="profile-tariff__progress-track">
                    <div
                      className="profile-tariff__progress-fill"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : demoTariff ? (
          <div className="profile-tariff__active-item">
            <div className="profile-tariff__active-top">
              <strong>{demoTariff.title}</strong>
              <span className="profile-tariff__badge">Активен</span>
            </div>
            <div className="profile-tariff__meta">
              <span>{demoTariff.priceLabel}</span>
              <span>
                до {formatDateTimeInTz(demoTariff.expiresAt, timezone)}
              </span>
            </div>
          </div>
        ) : (
          <div className="profile-tariff__basic">
            <div className="profile-tariff__active-top">
              <strong>{STUDENT_PROFILE_COPY.tariffFreeName}</strong>
              <span className="profile-tariff__badge is-neutral">
                {STUDENT_PROFILE_COPY.tariffFreePrice}
              </span>
            </div>
            <p className="profile-card__muted">
              {STUDENT_PROFILE_COPY.tariffFreeDesc}
            </p>
          </div>
        )}
      </section>

      <section className="profile-card">
        <h2 className="profile-card__title">
          {STUDENT_PROFILE_COPY.tariffChooseTitle}
        </h2>

        <div className="profile-tariff__recommend">
          {!hasPaidTariff && (
            <strong className="profile-tariff__recommend-title">
              {STUDENT_PROFILE_COPY.tariffRecommendTitle}
            </strong>
          )}
          <p className="profile-card__muted">
            {hasPaidTariff
              ? STUDENT_PROFILE_COPY.tariffSwitchText
              : STUDENT_PROFILE_COPY.tariffRecommendText}
          </p>
          <Link
            to="/student/tariffs"
            className="profile-btn profile-btn--primary profile-link-cta"
          >
            {STUDENT_PROFILE_COPY.tariffChangeBtn}
          </Link>
        </div>
      </section>
    </div>
  )
}
