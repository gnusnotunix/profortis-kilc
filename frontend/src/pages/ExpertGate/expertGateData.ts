import { getApiErrorMessage } from '../../api/errorMessages'
import type { Locale } from '../../api/types'

export { getApiErrorMessage }

// ============================================================================
// ТЕКСТЫ И СПРАВОЧНИКИ СТРОГОГО ПОРТАЛА ПРОФОРИЕНТОЛОГОВ (/ExpertGate)
// ============================================================================

export const EXPERT_GATE_COPY = {
  brand: 'Profortis',
  portalBadge: 'EXPERT PORTAL',
  sidebarTitle: 'Портал профориентологов',
  sidebarSubtitle:
    'Закрытый рабочий контур для практикующих специалистов по профориентации и карьерному консультированию.',
  pillars: [
    {
      num: '01',
      title: 'Модерация профиля (approved)',
      text: 'Доступ к каталогу и бронированиям открывается после проверки квалификации командой.',
    },
    {
      num: '02',
      title: 'Стандарты приватности',
      text: 'Контакты студентов скрыты; для несовершеннолетних видеосессии идут через защищённый TURN-ретранслятор.',
    },
    {
      num: '03',
      title: 'Единый рабочий контур',
      text: 'Расписание, слоты, учебные материалы и учёт проведённых уроков в одном кабинете.',
    },
  ],
  securityNote:
    'Безопасность: access-токен хранится только в оперативной памяти (без localStorage).',
  studentGateLink: 'Вход для студентов →',
  mockHint: 'Демо-режим (без бэкенда): код 2FA и верификации — 123456',
  tabs: {
    login: 'Вход в портал',
    register: 'Заявка эксперта',
  },
  steps: ['Учётные данные', 'Квалификация', 'Регламент и проверка'] as const,
  login: {
    title: 'Авторизация эксперта',
    identifierLabel: 'Корпоративный / личный Email или телефон',
    identifierPlaceholder: 'expert@profortis.kz',
    passwordLabel: 'Пароль',
    passwordPlaceholder: 'Введите пароль',
    forgotLink: 'Восстановить доступ',
    submit: 'Войти в портал',
    demoCredentials: 'Демо-вход: expert@profortis.kz / Expert123!',
    wrongRoleError:
      'Этот аккаунт зарегистрирован как студент. Перейдите на страницу входа для студентов.',
  },
  twoFactor: {
    title: 'Двухфакторная проверка',
    subtitle: 'Выберите канал получения одноразового кода (заглушка для MVP)',
    channels: {
      email: 'По почте (заглушка)',
      phone: 'По телефону (заглушка)',
    },
    codeLabel: 'Код подтверждения',
    codePlaceholder: '123456',
    submit: 'Подтвердить вход',
    back: 'Назад ко входу',
  },
  verifyEmail: {
    title: 'Подтверждение email',
    subtitle: 'Введите 6-значный код, отправленный на ваш email.',
    codeLabel: 'Код подтверждения',
    codePlaceholder: '123456',
    submit: 'Подтвердить email',
    resend: 'Отправить повторно',
    back: 'Вернуться ко входу',
  },
  submitted: {
    title: 'Заявка принята на проверку',
    subtitle:
      'Ваш email подтверждён. Профиль профориентолога передан команде на модерацию (статус approved). После подтверждения вы сможете принимать записи студентов.',
    toLogin: 'Перейти ко входу',
  },
  forgot: {
    title: 'Восстановление доступа',
    subtitle:
      'Если аккаунт существует, на указанный контакт отправлена инструкция.',
    identifierLabel: 'Email или телефон',
    sendCode: 'Отправить код',
    codeLabel: 'Код восстановления',
    newPasswordLabel: 'Новый пароль (строгий)',
    resetSubmit: 'Сохранить новый пароль',
    back: 'Вернуться ко входу',
    successMessage: 'Пароль обновлён. Войдите с новым паролем.',
  },
  step1: {
    fullNameLabel: 'ФИО по документам (приватно)',
    fullNamePlaceholder: 'Сатпаев Данияр Кайратович',
    displayNameLabel: 'Публичное имя в каталоге',
    displayNamePlaceholder: 'Данияр С.',
    emailLabel: 'Email (обязательно для верификации)',
    emailPlaceholder: 'expert@example.com',
    phoneLabel: 'Телефон (E.164, опционально)',
    phonePlaceholder: '+77001234567',
    passwordLabel: 'Пароль',
    passwordPlaceholder: 'Минимум 10 символов',
    confirmPasswordLabel: 'Подтверждение пароля',
    nextBtn: 'Далее к квалификации',
  },
  step2: {
    headlineLabel: 'Краткая специализация (мин. 10 символов)',
    headlinePlaceholder: 'Карьерный консультант, 9 лет в финтехе',
    yearsLabel: 'Опыт работы (лет)',
    educationLabel: 'Образование и сертификации (мин. 10 символов)',
    educationPlaceholder: 'МГУ, психология; ICF ACC',
    descriptionLabel: 'Опыт и методика работы (мин. 40 символов)',
    descriptionPlaceholder:
      'Опишите ваш профессиональный путь, целевую аудиторию и подход к профориентации...',
    languagesLabel: 'Языки консультаций',
    professionsLabel: 'Подтверждаемые профессии',
    photoUrlLabel: 'Ссылка на фото (HTTPS, опционально)',
    photoUrlPlaceholder: 'https://example.com/photo.jpg',
    localeLabel: 'Язык интерфейса',
    timezoneLabel: 'Часовой пояс',
    backBtn: 'Назад',
    nextBtn: 'Далее к проверке',
  },
  step3: {
    title: 'Проверка анкеты и регламент',
    moderationNotice:
      'После отправки анкеты профиль проходит обязательную проверку командой перед публикацией в каталоге.',
    backBtn: 'Назад',
    submitBtn: 'Отправить заявку',
  },
} as const

export const EXPERT_CONSENT_ITEMS = [
  {
    key: 'policy' as const,
    label: 'Принимаю политику организации и регламент эксперта (terms, privacy)',
    modalTitle: 'Политика организации и регламент эксперта',
    modalText:
      'Регламент эксперта Profortis (terms, privacy): вы подтверждаете достоверность сведений о квалификации и образовании, а также соглашаетесь на обработку персональных данных в соответствии с политикой платформы.',
  },
  {
    key: 'minorSafety' as const,
    label:
      'Обязуюсь соблюдать правила безопасности и приватности при работе с несовершеннолетними',
    modalTitle: 'Стандарты безопасности и приватности',
    modalText:
      'При работе со студентами, включая несовершеннолетних, запрещено запрашивать или передавать личные контакты (телефон, email, мессенджеры) вне платформы. Видеосессии с несовершеннолетними проходят через защищённый TURN-ретранслятор.',
  },
] as const

export const EXPERT_LOCALES: { value: Locale; label: string }[] = [
  { value: 'ru', label: 'Русский' },
  { value: 'kk', label: 'Қазақша' },
  { value: 'en', label: 'English' },
]

export function evaluateExpertPassword(password: string) {
  return {
    minLength: password.length >= 10,
    hasUpper: /[A-ZА-ЯЁ]/.test(password),
    hasLower: /[a-zа-яё]/.test(password),
    hasDigit: /\d/.test(password),
    hasSpecial: /[^A-Za-zА-Яа-яЁё0-9\s]/.test(password),
  }
}

export function isStrongExpertPassword(password: string): boolean {
  const rules = evaluateExpertPassword(password)
  return (
    rules.minLength &&
    rules.hasUpper &&
    rules.hasLower &&
    rules.hasDigit &&
    rules.hasSpecial
  )
}

export function isValidHttpsUrl(raw: string): boolean {
  if (!raw.trim()) return true
  try {
    const parsed = new URL(raw.trim())
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}
