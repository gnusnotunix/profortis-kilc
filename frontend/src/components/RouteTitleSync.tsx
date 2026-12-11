import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router'

function resolvePageTitle(pathname: string, search: string): string {
  const params = new URLSearchParams(search)
  const mode = params.get('mode')

  if (pathname === '/welcome') {
    return 'Profortis — Профориентация и карьерный путь'
  }
  if (pathname === '/Usergate' || pathname === '/usergate') {
    return mode === 'login'
      ? 'Вход для студентов — Profortis'
      : 'Регистрация студента — Profortis'
  }
  if (pathname === '/ExpertGate' || pathname === '/expertgate') {
    return mode === 'register'
      ? 'Заявка эксперта — Profortis'
      : 'Портал профориентологов — Profortis'
  }
  if (pathname === '/student/catalog') {
    return 'Каталог экспертов — Profortis'
  }
  if (matchPath('/student/experts/:expertId', pathname)) {
    return 'Профиль эксперта — Profortis'
  }
  if (pathname === '/student/lessons') {
    return 'Мои уроки — Profortis'
  }
  if (pathname === '/student/materials') {
    return 'Материалы — Profortis'
  }
  if (pathname === '/student/recordings') {
    return 'Записи уроков — Profortis'
  }
  if (pathname === '/student/profile') {
    return 'Профиль студента — Profortis'
  }
  if (pathname === '/student/tariffs') {
    return 'Выбор тарифа — Profortis'
  }
  if (pathname === '/expert/lessons') {
    return 'Уроки эксперта — Profortis'
  }
  if (pathname === '/expert/schedule') {
    return 'Расписание — Profortis'
  }
  if (pathname === '/expert/students') {
    return 'Мои ученики — Profortis'
  }
  if (pathname === '/expert/materials') {
    return 'Материалы эксперта — Profortis'
  }
  if (pathname === '/expert/earnings') {
    return 'Доход и отзывы — Profortis'
  }
  if (pathname === '/expert/profile') {
    return 'Профиль эксперта — Profortis'
  }
  if (matchPath('/lesson/:lessonId', pathname)) {
    return 'Видеоурок — Profortis'
  }
  if (pathname === '/admin') {
    return 'Панель администратора — Profortis'
  }
  return 'Profortis'
}

export function RouteTitleSync() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    document.title = resolvePageTitle(pathname, search)
  }, [pathname, search])

  return null
}
