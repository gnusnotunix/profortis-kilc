import type { ApiErrorCode } from '../api/types'

export function getApiErrorMessage(code: ApiErrorCode, fallback?: string): string {
  const map: Record<string, string> = {
    validation_error: 'Проверьте правильность заполнения полей.',
    unauthorized: 'Неверный логин или пароль.',
    token_expired: 'Сессия истекла. Войдите снова.',
    forbidden: 'Недостаточно прав для этого действия.',
    account_suspended: 'Аккаунт заблокирован. Обратитесь в поддержку.',
    verification_required: 'Подтвердите email перед входом в аккаунт.',
    not_found: 'Запись не найдена.',
    slot_unavailable:
      'Этот слот уже занят. Список свободного времени обновлён — выберите другое время.',
    no_lessons_left: 'В выбранной подписке не осталось доступных уроков.',
    subscription_inactive: 'Подписка не активна.',
    already_subscribed: 'У вас уже есть активная подписка с этим экспертом.',
    already_booked_intro:
      'Бесплатный ознакомительный урок с этим экспертом уже использован.',
    duplicate_request: 'Запрос уже обрабатывается или был выполнен ранее.',
    outside_booking_window:
      'Запись возможна не позднее чем за 2 часа до начала урока.',
    consent_required: 'Необходимо принять политику организации.',
    rate_limited: 'Слишком много попыток. Подождите немного.',
    network_error: 'Нет связи с сервером. Проверьте подключение.',
  }
  return map[code] || fallback || 'Произошла ошибка. Попробуйте ещё раз.'
}
