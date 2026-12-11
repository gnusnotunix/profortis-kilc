import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'
import { getStudentSubscriptions } from '../../api/studentProfile'
import { useAuth } from '../../context/useAuth'
import {
  getUserInitials,
  SUBSCRIPTIONS_UPDATED_EVENT,
  useStudentAvatar,
  useStudentDemoTariff,
} from '../../utils/studentAvatar'
import { STUDENT_NAV_ITEMS, STUDENT_SHELL_COPY } from './studentData'
import './StudentLayout.scss'

function NavIcon({ itemKey }: { itemKey: string }) {
  switch (itemKey) {
    case 'catalog':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'lessons':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <rect
            x="3"
            y="5"
            width="18"
            height="16"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M8 3v4M16 3v4M3 10h18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'materials':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
      )
    case 'recordings':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <rect
            x="3"
            y="6"
            width="14"
            height="12"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="m17 10 4-2v8l-4-2v-4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      )
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle
            cx="12"
            cy="8"
            r="4"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M5 20a7 7 0 0 1 14 0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      )
  }
}

export function StudentLayout() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
  const avatarUrl = useStudentAvatar(user?.id)
  const demoTariff = useStudentDemoTariff(user?.id)
  const [activePlanName, setActivePlanName] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id || user.role !== 'student') return
    let cancelled = false

    const loadTariff = () => {
      void getStudentSubscriptions()
        .then((res) => {
          if (cancelled) return
          const active = res.items.find((sub) => sub.status === 'active')
          setActivePlanName(active ? active.plan.name : null)
        })
        .catch(() => {})
    }

    loadTariff()
    window.addEventListener(SUBSCRIPTIONS_UPDATED_EVENT, loadTariff)
    return () => {
      cancelled = true
      window.removeEventListener(SUBSCRIPTIONS_UPDATED_EVENT, loadTariff)
    }
  }, [user?.id, user?.role])

  if (isLoading) {
    return (
      <div className="student-shell__loading">Загрузка кабинета...</div>
    )
  }

  if (!user) {
    return <Navigate to="/Usergate?mode=login" replace />
  }

  if (user.role === 'expert') {
    return <Navigate to="/expert" replace />
  }

  const handleLogout = async () => {
    await logout()
    navigate('/welcome')
  }

  return (
    <div className="student-shell">
      {/* Десктопный левый сайдбар */}
      <aside className="student-shell__sidebar">
        <div className="student-shell__sidebar-top">
          <div className="student-shell__brand-row">
            <NavLink to="/welcome" className="student-shell__brand">
              {STUDENT_SHELL_COPY.brand}
            </NavLink>
            <span className="student-shell__role-badge">
              {STUDENT_SHELL_COPY.roleBadge}
            </span>
          </div>

          <nav className="student-shell__nav" aria-label="Навигация студента">
            {STUDENT_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                className={({ isActive }) =>
                  `student-shell__nav-link ${isActive ? 'is-active' : ''}`
                }
              >
                <NavIcon itemKey={item.key} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="student-shell__user-box">
          <NavLink
            to="/student/profile"
            className={({ isActive }) =>
              `student-shell__profile-card ${isActive ? 'is-active' : ''}`
            }
            title={STUDENT_SHELL_COPY.profileHint}
          >
            <div className="student-shell__avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.display_name} />
              ) : (
                <span>{getUserInitials(user.display_name)}</span>
              )}
            </div>

            <div className="student-shell__profile-info">
              <div className="student-shell__profile-top">
                <span className="student-shell__user-name">
                  {user.display_name}
                </span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="m9 6 6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="student-shell__user-meta">
                <span>{user.timezone}</span>
                {user.is_minor && (
                  <span className="student-shell__minor-pill">
                    {STUDENT_SHELL_COPY.minorBadge}
                  </span>
                )}
              </div>

              <span
                className={`student-shell__tariff-pill ${activePlanName || demoTariff ? 'is-paid' : ''}`}
              >
                {activePlanName ??
                  demoTariff?.priceLabel ??
                  STUDENT_SHELL_COPY.defaultTariff}
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            className="student-shell__logout"
            onClick={handleLogout}
          >
            {STUDENT_SHELL_COPY.logout}
          </button>
        </div>
      </aside>

      {/* Мобильная верхняя шапка */}
      <header className="student-shell__mobile-header">
        <NavLink to="/welcome" className="student-shell__brand">
          {STUDENT_SHELL_COPY.brand}
        </NavLink>
        <div className="student-shell__mobile-actions">
          <NavLink
            to="/student/profile"
            className="student-shell__mobile-profile"
          >
            <span className="student-shell__mobile-avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.display_name} />
              ) : (
                getUserInitials(user.display_name)
              )}
            </span>
            <span className="student-shell__mobile-user">
              {user.display_name}
            </span>
          </NavLink>
          <button
            type="button"
            className="student-shell__mobile-logout"
            onClick={handleLogout}
          >
            {STUDENT_SHELL_COPY.logout}
          </button>
        </div>
      </header>

      {/* Основная рабочая область */}
      <main className="student-shell__main">
        <Outlet />
      </main>

      {/* Мобильное нижнее меню */}
      <nav
        className="student-shell__bottom-nav"
        aria-label="Мобильная навигация"
      >
        {STUDENT_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            className={({ isActive }) =>
              `student-shell__bottom-link ${isActive ? 'is-active' : ''}`
            }
          >
            <NavIcon itemKey={item.key} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
