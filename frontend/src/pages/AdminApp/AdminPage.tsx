import { useEffect, useState } from 'react'
import {
  Calendar,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Moon,
  Shield,
  Sun,
  Users,
} from 'lucide-react'
import { Link } from 'react-router'
import {
  adminLogout,
  getAdminMe,
  getAdminOverview,
  type AdminOverview,
} from '../../api/admin'
import { toggleTheme, useTheme } from '../../utils/theme'
import { AdminLoginView } from './AdminLoginView'
import { AdminMeetingsTab } from './AdminMeetingsTab'
import { AdminSubscriptionsTab } from './AdminSubscriptionsTab'
import { AdminUsersTab } from './AdminUsersTab'
import './AdminPage.scss'

type AdminTab = 'overview' | 'users' | 'meetings' | 'subscriptions'

export function AdminPage() {
  const theme = useTheme()
  const [authChecked, setAuthChecked] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [tab, setTab] = useState<AdminTab>('overview')
  const [overview, setOverview] = useState<AdminOverview | null>(null)

  useEffect(() => {
    let cancelled = false
    void getAdminMe()
      .then(() => {
        if (cancelled) return
        setIsAuthenticated(true)
        setAuthChecked(true)
      })
      .catch(() => {
        if (cancelled) return
        setIsAuthenticated(false)
        setAuthChecked(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    void getAdminOverview()
      .then((res) => {
        if (!cancelled) setOverview(res)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, tab])

  const handleLogout = async () => {
    await adminLogout().catch(() => {})
    setIsAuthenticated(false)
    setOverview(null)
  }

  if (!authChecked) {
    return <div className="admin-loading">Проверка сессии администратора...</div>
  }

  if (!isAuthenticated) {
    return (
      <AdminLoginView
        onSuccess={() => {
          setIsAuthenticated(true)
          setTab('overview')
        }}
      />
    )
  }

  return (
    <div className="admin-shell">
      <aside className="admin-shell__sidebar">
        <div className="admin-shell__top">
          <div className="admin-shell__brand-row">
            <Link to="/welcome" className="admin-shell__brand">
              Profortis
            </Link>
            <div className="admin-shell__brand-actions">
              <span className="admin-shell__badge">ADMIN</span>
              <button
                type="button"
                className="admin-shell__theme-btn"
                aria-label="Переключить тему"
                onClick={toggleTheme}
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>

          <nav className="admin-shell__nav" aria-label="Навигация админа">
            <button
              type="button"
              className={`admin-shell__nav-btn ${tab === 'overview' ? 'is-active' : ''}`}
              onClick={() => setTab('overview')}
            >
              <LayoutDashboard size={18} />
              <span>Обзор</span>
            </button>
            <button
              type="button"
              className={`admin-shell__nav-btn ${tab === 'users' ? 'is-active' : ''}`}
              onClick={() => setTab('users')}
            >
              <Users size={18} />
              <span>Пользователи</span>
            </button>
            <button
              type="button"
              className={`admin-shell__nav-btn ${tab === 'meetings' ? 'is-active' : ''}`}
              onClick={() => setTab('meetings')}
            >
              <Calendar size={18} />
              <span>Встречи</span>
            </button>
            <button
              type="button"
              className={`admin-shell__nav-btn ${tab === 'subscriptions' ? 'is-active' : ''}`}
              onClick={() => setTab('subscriptions')}
            >
              <CreditCard size={18} />
              <span>Подписки</span>
            </button>
          </nav>
        </div>

        <div className="admin-shell__footer">
          <div className="admin-shell__admin-card">
            <Shield size={18} />
            <div>
              <strong>admin</strong>
              <span>Полный доступ</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            onClick={() => void handleLogout()}
          >
            <LogOut size={15} />
            <span>Выйти</span>
          </button>
        </div>
      </aside>

      <main className="admin-shell__main">
        {tab === 'overview' && (
          <div className="admin-section">
            <header className="admin-header">
              <h1>Панель администратора</h1>
              <p>
                Полное управление пользователями, подписками и тестовыми
                встречами WebRTC.
              </p>
            </header>

            <div className="admin-kpi-grid">
              <div className="admin-kpi-card">
                <span>Всего пользователей</span>
                <strong>{overview?.total_users ?? '—'}</strong>
              </div>
              <div className="admin-kpi-card">
                <span>Студентов / Экспертов</span>
                <strong>
                  {overview
                    ? `${overview.students_count} / ${overview.experts_count}`
                    : '—'}
                </strong>
              </div>
              <div className="admin-kpi-card">
                <span>Активных подписок</span>
                <strong>{overview?.active_subscriptions_count ?? '—'}</strong>
              </div>
              <div className="admin-kpi-card">
                <span>Всего / Активных встреч</span>
                <strong>
                  {overview
                    ? `${overview.lessons_count} / ${overview.live_lessons_count}`
                    : '—'}
                </strong>
              </div>
            </div>

            <div className="admin-card">
              <h2>Быстрый запуск тестовой встречи</h2>
              <p>
                Перейдите во вкладку «Встречи» и нажмите «Начать прямо сейчас»,
                чтобы открыть WebRTC-комнату для любого студента и эксперта без
                ожидания 2 часов.
              </p>
              <div className="admin-actions-row">
                <button
                  type="button"
                  className="admin-btn admin-btn--primary"
                  onClick={() => setTab('meetings')}
                >
                  Создать встречу
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  onClick={() => setTab('users')}
                >
                  Управлять пользователями
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && <AdminUsersTab />}
        {tab === 'meetings' && <AdminMeetingsTab />}
        {tab === 'subscriptions' && (
          <AdminSubscriptionsTab plans={overview?.plans ?? []} />
        )}
      </main>
    </div>
  )
}
