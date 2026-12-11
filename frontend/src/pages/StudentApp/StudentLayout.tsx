import { useEffect, useState } from 'react'
import {
  Calendar,
  ChevronRight,
  FolderOpen,
  LayoutGrid,
  Moon,
  Sun,
  Video,
} from 'lucide-react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'
import { getStudentSubscriptions } from '../../api/studentProfile'
import { useAuth } from '../../context/useAuth'
import {
  getUserInitials,
  SUBSCRIPTIONS_UPDATED_EVENT,
  useStudentAvatar,
} from '../../utils/studentAvatar'
import { toggleTheme, useTheme } from '../../utils/theme'
import { STUDENT_NAV_ITEMS, STUDENT_SHELL_COPY } from './studentData'
import './StudentLayout.scss'

function NavIcon({ itemKey }: { itemKey: string }) {
  switch (itemKey) {
    case 'catalog':
      return <LayoutGrid size={18} />
    case 'lessons':
      return <Calendar size={18} />
    case 'materials':
      return <FolderOpen size={18} />
    default:
      return <Video size={18} />
  }
}

export function StudentLayout() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  const avatarUrl = useStudentAvatar(user?.id)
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
      <aside className="student-shell__sidebar">
        <div className="student-shell__sidebar-top">
          <div className="student-shell__brand-row">
            <NavLink to="/welcome" className="student-shell__brand">
              {STUDENT_SHELL_COPY.brand}
            </NavLink>
            <div className="student-shell__brand-actions">
              <span className="student-shell__role-badge">
                {STUDENT_SHELL_COPY.roleBadge}
              </span>
              <button
                type="button"
                className="student-shell__theme-btn"
                aria-label="Переключить тему"
                onClick={toggleTheme}
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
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
                <ChevronRight size={14} aria-hidden="true" />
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
                className={`student-shell__tariff-pill ${activePlanName ? 'is-paid' : ''}`}
              >
                {activePlanName ?? STUDENT_SHELL_COPY.defaultTariff}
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

      <header className="student-shell__mobile-header">
        <NavLink to="/welcome" className="student-shell__brand">
          {STUDENT_SHELL_COPY.brand}
        </NavLink>
        <div className="student-shell__mobile-actions">
          <button
            type="button"
            className="student-shell__theme-btn"
            aria-label="Переключить тему"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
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

      <main className="student-shell__main">
        <Outlet />
      </main>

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
