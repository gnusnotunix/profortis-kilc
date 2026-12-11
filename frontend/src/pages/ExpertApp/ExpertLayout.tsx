import {
  BarChart3,
  Calendar,
  ChevronRight,
  Clock,
  FolderOpen,
  Moon,
  Sun,
  Users,
} from 'lucide-react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../../context/useAuth'
import { getUserInitials, useStudentAvatar } from '../../utils/studentAvatar'
import { toggleTheme, useTheme } from '../../utils/theme'
import { EXPERT_NAV_ITEMS, EXPERT_SHELL_COPY } from './expertData'
import './ExpertLayout.scss'
import './ExpertApp.scss'

function ExpertNavIcon({ itemKey }: { itemKey: string }) {
  switch (itemKey) {
    case 'lessons':
      return <Calendar size={18} />
    case 'schedule':
      return <Clock size={18} />
    case 'students':
      return <Users size={18} />
    case 'materials':
      return <FolderOpen size={18} />
    default:
      return <BarChart3 size={18} />
  }
}

export function ExpertLayout() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  const avatarUrl = useStudentAvatar(user?.id)

  if (isLoading) {
    return (
      <div className="expert-shell__loading">Загрузка кабинета эксперта...</div>
    )
  }

  if (!user) {
    return <Navigate to="/ExpertGate?mode=login" replace />
  }

  if (user.role !== 'expert') {
    return <Navigate to="/student" replace />
  }

  const handleLogout = async () => {
    await logout()
    navigate('/welcome')
  }

  return (
    <div className="expert-shell">
      <aside className="expert-shell__sidebar">
        <div className="expert-shell__sidebar-top">
          <div className="expert-shell__brand-row">
            <NavLink to="/welcome" className="expert-shell__brand">
              {EXPERT_SHELL_COPY.brand}
            </NavLink>
            <div className="expert-shell__brand-actions">
              <span className="expert-shell__role-badge">
                {EXPERT_SHELL_COPY.roleLabel}
              </span>
              <button
                type="button"
                className="expert-shell__theme-btn"
                aria-label="Переключить тему"
                onClick={toggleTheme}
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>

          <nav className="expert-shell__nav" aria-label="Навигация эксперта">
            {EXPERT_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                className={({ isActive }) =>
                  `expert-shell__nav-link ${isActive ? 'is-active' : ''}`
                }
              >
                <ExpertNavIcon itemKey={item.key} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="expert-shell__user-box">
          <NavLink
            to="/expert/profile"
            className={({ isActive }) =>
              `expert-shell__profile-card ${isActive ? 'is-active' : ''}`
            }
            title={EXPERT_SHELL_COPY.profileHint}
          >
            <div className="expert-shell__avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.display_name} />
              ) : (
                <span>{getUserInitials(user.display_name)}</span>
              )}
            </div>

            <div className="expert-shell__profile-info">
              <div className="expert-shell__profile-top">
                <span className="expert-shell__user-name">
                  {user.display_name}
                </span>
                <ChevronRight size={14} aria-hidden="true" />
              </div>
              <span className="expert-shell__user-tz">{user.timezone}</span>
              <span className="expert-shell__role-pill">
                {EXPERT_SHELL_COPY.roleLabel}
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            className="expert-shell__logout"
            onClick={handleLogout}
          >
            {EXPERT_SHELL_COPY.logout}
          </button>
        </div>
      </aside>

      <header className="expert-shell__mobile-header">
        <NavLink to="/welcome" className="expert-shell__brand">
          {EXPERT_SHELL_COPY.brand}
        </NavLink>
        <div className="expert-shell__mobile-actions">
          <button
            type="button"
            className="expert-shell__theme-btn"
            aria-label="Переключить тему"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <NavLink
            to="/expert/profile"
            className="expert-shell__mobile-profile"
          >
            <span className="expert-shell__mobile-avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.display_name} />
              ) : (
                getUserInitials(user.display_name)
              )}
            </span>
            <span className="expert-shell__mobile-user">
              {user.display_name}
            </span>
          </NavLink>
          <button
            type="button"
            className="expert-shell__mobile-logout"
            onClick={handleLogout}
          >
            {EXPERT_SHELL_COPY.logout}
          </button>
        </div>
      </header>

      <main className="expert-shell__main">
        <Outlet />
      </main>

      <nav
        className="expert-shell__bottom-nav"
        aria-label="Мобильная навигация эксперта"
      >
        {EXPERT_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            className={({ isActive }) =>
              `expert-shell__bottom-link ${isActive ? 'is-active' : ''}`
            }
          >
            <ExpertNavIcon itemKey={item.key} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
