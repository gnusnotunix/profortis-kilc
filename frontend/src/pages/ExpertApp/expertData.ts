import type { EducationStage, LessonStatus } from '../../api/types'

export const EXPERT_NAV_ITEMS = [
  { to: '/expert/lessons', label: 'Уроки', key: 'lessons' },
  { to: '/expert/schedule', label: 'Расписание', key: 'schedule' },
  { to: '/expert/students', label: 'Ученики', key: 'students' },
  { to: '/expert/materials', label: 'Материалы', key: 'materials' },
  { to: '/expert/earnings', label: 'Доход и отзывы', key: 'earnings' },
] as const

export const EXPERT_SHELL_COPY = {
  brand: 'Profortis',
  portalBadge: 'EXPERT PORTAL',
  roleLabel: 'Профориентолог',
  profileHint: 'Открыть профиль эксперта',
  logout: 'Выйти',
} as const

export const WEEKDAYS = [
  { value: 0, short: 'Пн', full: 'Понедельник' },
  { value: 1, short: 'Вт', full: 'Вторник' },
  { value: 2, short: 'Ср', full: 'Среда' },
  { value: 3, short: 'Чт', full: 'Четверг' },
  { value: 4, short: 'Пт', full: 'Пятница' },
  { value: 5, short: 'Сб', full: 'Суббота' },
  { value: 6, short: 'Вс', full: 'Воскресенье' },
] as const

export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  scheduled: 'Запланирован',
  in_progress: 'Идёт сейчас',
  completed: 'Завершён',
  failed_technical: 'Тех. сбой',
  cancelled_by_student: 'Отменён учеником',
  cancelled_by_expert: 'Отменён вами',
  no_show_student: 'Неявка ученика',
  no_show_expert: 'Неявка эксперта',
}

export const EDUCATION_STAGE_LABELS: Record<EducationStage, string> = {
  school: 'Школа',
  college: 'Колледж',
  university: 'Университет',
}
