import { getApiErrorMessage } from '../../api/errorMessages'
import type { EducationStage, Locale } from '../../api/types'

export { getApiErrorMessage }

// ============================================================================
// ВСЕ ТЕКСТЫ И СПРАВОЧНИКИ ДЛЯ СТРАНИЦЫ СТУДЕНТА (/Usergate)
// ============================================================================

export const USER_GATE_COPY = {
  brand: 'Profortis',
  mockHint: 'Демо-режим (без бэкенда): код подтверждения и 2FA — 123456',
  tabs: {
    login: 'Вход',
    register: 'Регистрация',
  },
  roleSwitch: {
    toExpert: 'Я профориентолог',
  },
  road: {
    login: ['Вход в аккаунт', '2FA: почта или телефон'],
    register: ['Данные аккаунта', 'Личное или родительское подтверждение'],
  },
  login: {
    identifierLabel: 'Email или телефон',
    identifierPlaceholder: 'student@profortis.kz или +77001112233',
    passwordLabel: 'Пароль',
    passwordPlaceholder: 'Введите пароль',
    forgotLink: 'Забыли пароль?',
    submit: 'Войти',
    demoCredentials: 'Демо-вход: student@profortis.kz / Student123!',
  },
  twoFactor: {
    title: 'Двухфакторная проверка',
    subtitle: 'Выберите способ получения одноразового кода (заглушка для MVP)',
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
    title: 'Подтвердите email',
    subtitle: 'Мы отправили 6-значный код на вашу почту.',
    codeLabel: 'Код из письма',
    codePlaceholder: '123456',
    submit: 'Подтвердить',
    resend: 'Отправить повторно',
    back: 'Вернуться ко входу',
  },
  forgot: {
    title: 'Восстановление пароля',
    subtitle:
      'Если аккаунт с таким email или телефоном существует, мы отправим код восстановления.',
    identifierLabel: 'Email или телефон',
    sendCode: 'Отправить код',
    codeLabel: 'Код восстановления (6 цифр)',
    newPasswordLabel: 'Новый пароль',
    resetSubmit: 'Сохранить новый пароль',
    back: 'Вернуться ко входу',
    successMessage: 'Пароль обновлён. Теперь вы можете войти.',
  },
  registerStep1: {
    fullNameLabel: 'ФИО (приватно)',
    fullNamePlaceholder: 'Иванов Иван Иванович',
    displayNameLabel: 'Имя в профиле',
    displayNamePlaceholder: 'Иван И.',
    emailLabel: 'Email',
    emailPlaceholder: 'name@example.com',
    phoneLabel: 'Телефон',
    phonePlaceholder: '+7 (700) 000-00-00',
    passwordLabel: 'Пароль',
    passwordPlaceholder: 'Минимум 8 символов',
    confirmPasswordLabel: 'Повторите пароль',
    nextBtn: 'Далее',
  },
  registerStep2: {
    dobLabel: 'Дата рождения',
    stageLabel: 'Ступень обучения',
    gradeLabel: 'Класс или курс',
    gradePlaceholder: 'Например: 10 класс или 2 курс',
    localeLabel: 'Язык интерфейса',
    guardianBadge: 'Требуется подтверждение родителя / опекуна (до 18 лет)',
    selfBadge: 'Личное подтверждение (18+)',
    guardianTitle: 'Данные родителя или опекуна',
    guardianName: 'ФИО родителя / опекуна',
    guardianPhone: 'Телефон родителя / опекуна',
    guardianEmail: 'Email родителя / опекуна',
    backBtn: 'Назад',
    submit: 'Зарегистрироваться',
  },
} as const

export const USER_CONSENT_ITEMS = [
  {
    key: 'policy' as const,
    required: true,
    label: 'Я принимаю политику организации',
    modalTitle: 'Политика организации и обработка данных',
    modalText:
      'Заглушка текста соглашения: регистрируясь на платформе Profortis, вы (или ваш законный представитель, если вам меньше 18 лет) принимаете пользовательское соглашение (terms) и политику конфиденциальности (privacy). Email и телефон не передаются другим пользователям.',
  },
  {
    key: 'recording' as const,
    required: false,
    label: 'Я даю согласие на видео-записи',
    modalTitle: 'Согласие на видео-запись уроков',
    modalText:
      'Заглушка текста соглашения: запись видеоурока (WebRTC) может вестись только на стороне студента и только при наличии явного согласия (recording). Записи хранятся ограниченное время и могут быть удалены в личном кабинете, если по уроку не открыта жалоба.',
  },
] as const

export const EDUCATION_STAGES: { value: EducationStage; label: string }[] = [
  { value: 'school', label: 'Школа' },
  { value: 'college', label: 'Колледж' },
  { value: 'university', label: 'Университет' },
]

export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'ru', label: 'Русский' },
  { value: 'kk', label: 'Қазақша' },
  { value: 'en', label: 'English' },
]
