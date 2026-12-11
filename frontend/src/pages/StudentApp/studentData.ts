import type { ExpertSort, Locale } from '../../api/types'

// ============================================================================
// ТЕКСТЫ И НАСТРОЙКИ КАБИНЕТА СТУДЕНТА (/student/*)
// ============================================================================

export const STUDENT_NAV_ITEMS = [
  { to: '/student/catalog', label: 'Каталог', key: 'catalog' },
  { to: '/student/lessons', label: 'Мои уроки', key: 'lessons' },
  { to: '/student/materials', label: 'Материалы', key: 'materials' },
  { to: '/student/recordings', label: 'Записи', key: 'recordings' },
] as const

export const STUDENT_SHELL_COPY = {
  brand: 'Profortis',
  roleBadge: 'Студент',
  minorBadge: 'До 18 лет',
  defaultTariff: 'Бесплатный · 0 ₸',
  profileHint: 'Открыть профиль',
  logout: 'Выйти',
}

export const CATALOG_COPY = {
  title: 'Каталог экспертов',
  subtitle:
    'Выберите профессию и практикующего специалиста для индивидуальных занятий.',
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
  bookingBadge: 'Индивидуальный урок · 45 мин',
  timezonePrefix: 'Часовой пояс:',
  selectSlotHint: 'Выберите удобное время:',
  noSlots: 'На ближайшие дни свободных окон нет.',
  bookButton: 'Записаться на урок',
}

export const BOOKING_MODAL_COPY = {
  title: 'Подтверждение записи',
  lessonKindLabel: 'Формат',
  lessonKindValue: 'Индивидуальный урок (45 мин)',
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
} as const

export const POPULAR_TIMEZONES = [
  'Asia/Almaty',
  'Asia/Aqtobe',
  'Asia/Qyzylorda',
  'Asia/Atyrau',
  'Asia/Tashkent',
  'Asia/Bishkek',
  'Europe/Moscow',
  'Europe/Minsk',
  'Europe/Kyiv',
  'Asia/Baku',
  'Asia/Tbilisi',
  'Asia/Dubai',
  'Europe/Berlin',
  'Europe/London',
  'UTC',
] as const

export const STUDENT_PROFILE_COPY = {
  title: 'Профиль студента',
  subtitle:
    'Управляйте личной информацией, аватаром, часовым поясом и активным тарифом.',
  loading: 'Загружаем данные профиля...',
  avatarTitle: 'Фото профиля',
  uploadPhoto: 'Загрузить фото',
  removePhoto: 'Удалить',
  aboutTitle: 'Личная информация и регион',
  fullNameLabel: 'ФИО (приватно)',
  displayNameLabel: 'Публичное имя',
  stageLabel: 'Ступень обучения',
  gradeLabel: 'Класс или курс',
  gradePlaceholder: 'Например: 10 класс или 2 курс',
  timezoneLabel: 'Часовой пояс',
  detectTimezone: 'Определить мой пояс',
  localTimeLabel: 'Сейчас по выбранному времени:',
  localeLabel: 'Язык интерфейса',
  resetBtn: 'Сбросить',
  saveBtn: 'Сохранить изменения',
  savingBtn: 'Сохраняем...',
  saveSuccess: 'Профиль успешно обновлён.',
  tariffCurrentTitle: 'Текущий тариф',
  tariffFreeName: 'Бесплатный тариф',
  tariffFreePrice: '0 ₸',
  tariffFreeDesc:
    'На бесплатном тарифе уроки недоступны. Перейдите на платный тариф, чтобы начать занятия с профориентологом.',
  tariffChooseTitle: 'Подключить или сменить тариф',
  tariffRecommendTitle: 'Перейдите на платный тариф',
  tariffRecommendText:
    'Откройте доступ к индивидуальным платным урокам с профориентологами, разбору карьерной траектории и учебным материалам.',
  tariffSwitchText:
    'Вы можете сменить текущий тариф или продлить подписку на странице выбора тарифов.',
  tariffChangeBtn: 'Сменить тариф',
  toCatalog: 'Перейти в каталог',
} as const

export const PAID_TARIFF_PLANS = [
  {
    key: '240k',
    title: 'Тариф 240.000 ₸/полгода',
    priceLabel: '240.000 ₸/полгода',
    amountLabel: '240.000 ₸',
    periodLabel: '6 месяцев',
    features: [
      'Платные индивидуальные уроки с профориентологами',
      'Персональный карьерный план и разбор профессий',
      'Доступ к учебным материалам и записям занятий',
    ],
  },
  {
    key: '360k',
    title: 'Тариф 360.000 ₸/полгода',
    priceLabel: '360.000 ₸/полгода',
    amountLabel: '360.000 ₸',
    periodLabel: '6 месяцев',
    features: [
      'Расширенный пакет платных уроков с профориентологами',
      'Углублённое сопровождение и приоритетная запись',
      'Все учебные материалы и записи консультаций',
    ],
  },
] as const
