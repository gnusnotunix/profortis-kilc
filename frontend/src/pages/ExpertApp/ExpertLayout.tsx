import { Navigate, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../../context/useAuth'
import { getUserInitials, useStudentAvatar } from '../../utils/studentAvatar'
import { EXPERT_NAV_ITEMS, EXPERT_SHELL_COPY } from './expertData'
import './ExpertLayout.scss'
import './ExpertApp.scss'

function ExpertNavIcon({ itemKey }: { itemKey: string }) {
  switch (itemKey) {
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
    case 'schedule':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M12 7v5l3 2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'students':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle
            cx="9"
            cy="8"
            r="3.5"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M3 19a6 6 0 0 1 12 0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M16 11a3 3 0 1 0 0-6M21 19a5 5 0 0 0-4-4.9"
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
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 19h16M7 15V9m5 6V5m5 10v-4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      )
  }
}

export function ExpertLayout() {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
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
            <span className="expert-shell__badge">
              {EXPERT_SHELL_COPY.portalBadge}
            </span>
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
