import type { ExpertSort, Locale } from '../../api/types'

// ============================================================================
// ТЕКСТЫ И НАСТРОЙКИ КАБИНЕТА СТУДЕНТА (/student/*)
// ============================================================================

export const STUDENT_NAV_ITEMS = [
  { to: '/student/catalog', label: 'Каталог', key: 'catalog' },
  { to: '/student/lessons', label: 'Мои уроки', key: 'lessons' },
  { to: '/student/subscriptions', label: 'Подписки', key: 'subscriptions' },
  { to: '/student/materials', label: 'Материалы', key: 'materials' },
  { to: '/student/recordings', label: 'Записи', key: 'recordings' },
  { to: '/student/profile', label: 'Профиль', key: 'profile' },
] as const

export const STUDENT_SHELL_COPY = {
  brand: 'Profortis',
  roleBadge: 'Студент',
  minorBadge: 'До 18 лет',
  logout: 'Выйти',
}

export const CATALOG_COPY = {
  title: 'Каталог экспертов',
  subtitle:
    'Выберите профессию и практикующего специалиста. Первый ознакомительный урок — бесплатный.',
  searchPlaceholder: 'Поиск по имени, профессии или навыку...',
  allProfessions: 'Все профессии',
  resetFilters: 'Сбросить фильтры',
  loadMore: 'Показать ещё',
  loading: 'Загружаем экспертов...',
  emptyTitle: 'Никого не найдено',
  emptyText: 'Попробуйте изменить фильтры или сбросить поиск.',
  errorText: 'Не удалось загрузить каталог экспертов.',
  retry: 'Повторить',
  bookCta: 'Выбрать время',
  nextSlotPrefix: 'Ближайшее окно:',
  noSlots: 'Нет свободных окон',
}

export const SORT_OPTIONS: { value: ExpertSort; label: string }[] = [
  { value: 'rating', label: 'По рейтингу' },
  { value: 'experience', label: 'По опыту' },
  { value: 'soonest', label: 'Ближайшее окно' },
]

export const LANGUAGE_LABELS: Record<Locale, string> = {
  ru: 'Русский',
  kk: 'Қазақша',
  en: 'English',
}

export const EXPERT_DETAIL_COPY = {
  backToCatalog: '← К каталогу экспертов',
  aboutTitle: 'О специалисте',
  educationTitle: 'Образование и квалификация',
  reviewsTitle: 'Отзывы студентов',
  noReviews: 'Пока нет отзывов.',
  bookingBadge: 'Бесплатный вводный урок · 45 мин',
  timezonePrefix: 'Часовой пояс:',
  selectSlotHint: 'Выберите удобное время:',
  noSlots: 'На ближайшие дни свободных окон нет.',
  bookButton: 'Записаться на бесплатный урок',
}

export const BOOKING_MODAL_COPY = {
  title: 'Подтверждение записи',
  lessonKindLabel: 'Формат',
  lessonKindValue: 'Бесплатный ознакомительный урок (45 мин)',
  expertLabel: 'Эксперт',
  dateTimeLabel: 'Дата и время',
  privacyNote:
    'Эксперт увидит только ваше публичное имя и ступень обучения. Email и телефон не передаются.',
  cancel: 'Отмена',
  confirm: 'Подтвердить запись',
  submitting: 'Бронируем...',
  successTitle: 'Вы записаны на урок!',
  successText:
    'Урок добавлен в раздел «Мои уроки». Кнопка входа откроется за 10 минут до начала.',
  toLessons: 'Перейти в «Мои уроки»',
  close: 'Закрыть',
}

export const STUB_SECTIONS = {
  subscriptions: {
    title: 'Подписки и тарифы',
    description:
      'Здесь будут доступны пакеты уроков с выбранным экспертом и история платежей. Раздел будет подключён на следующем этапе.',
  },
  materials: {
    title: 'Учебные материалы',
    description:
      'Здесь появятся файлы и ссылки, которыми с вами поделятся эксперты после консультаций.',
  },
  recordings: {
    title: 'Записи уроков',
    description:
      'Здесь будут храниться ваши видеозаписи уроков (при наличии согласия на запись).',
  },
  profile: {
    title: 'Профиль студента',
    description:
      'Настройки отображаемого имени, ступени обучения, часового пояса и языка интерфейса.',
  },
} as const
