import { Navigate, useNavigate } from 'react-router'
import type { UserRole } from '../../api/types'
import { useAuth } from '../../context/AuthContext'

interface DashboardStubPageProps {
  expectedRole: UserRole
}

export function DashboardStubPage({ expectedRole }: DashboardStubPageProps) {
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div style={{ padding: 40, fontFamily: 'var(--font-family-base)' }}>
        Загрузка профиля...
      </div>
    )
  }

  if (!user) {
    return (
      <Navigate
        to={expectedRole === 'expert' ? '/ExpertGate' : '/Usergate'}
        replace
      />
    )
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: '#f7f7f5',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          padding: 32,
          borderRadius: 24,
          backgroundColor: '#ffffff',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.06)',
        }}
      >
        <h1 style={{ fontSize: 28, marginBottom: 12 }}>
          Добро пожаловать, {user.display_name}
        </h1>
        <p style={{ color: '#555555', marginBottom: 20 }}>
          Временная заглушка личного кабинета ({user.role}).
        </p>
        <ul style={{ listStyle: 'none', padding: 0, marginBottom: 24 }}>
          <li>Роль: {user.role}</li>
          <li>Статус: {user.status}</li>
          <li>Часовой пояс: {user.timezone}</li>
          <li>Язык: {user.locale}</li>
          {user.role === 'student' && (
            <li>Несовершеннолетний: {user.is_minor ? 'Да' : 'Нет'}</li>
          )}
        </ul>
        <button
          type="button"
          className="welcome-btn-primary"
          style={{ width: '100%', height: 48 }}
          onClick={async () => {
            await logout()
            navigate('/welcome')
          }}
        >
          Выйти
        </button>
      </div>
    </main>
  )
}
