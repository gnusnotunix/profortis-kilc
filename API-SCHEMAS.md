# Платформа карьерного наставничества — API и модель данных

## 0. Как читать

- **Фронтенд:** разделы 2, 4, 5, 6, 7, 8, 9. Раздел 3 (база данных) — справочный.
---

## 1. Продукт

- Две роли: **студент** (школьник или студент вуза) и **эксперт** (практикующий специалист). Аккаунты экспертов в MVP создаёт команда, регистрации экспертов нет.
- Эксперты привязаны к **профессиям**. Студент ищет и фильтрует.
- Первый урок с экспертом **бесплатный** (один на пару «студент — эксперт»). Дальше студент покупает **тариф**: пакет из N уроков на срок, с одним экспертом.
- Урок — видео 1:1 внутри платформы (WebRTC), либо Zoom API.
- Студент может быть несовершеннолетним. Отсюда согласия, скрытые контакты и запись урока только на стороне студента.

---

## 2. Соглашения (контракт для фронтенда)

**База:** `/api/v1`, JSON, UTF-8.

**Уровни доступа**

| Метка | Кто |
|---|---|
| Public | Без входа |
| Auth | Любой вошедший |
| Student | Роль `student` |
| Expert | Роль `expert`, статус профиля `approved` |

- Сервер проверяет роль и владельца записи **при каждом запросе**. Скрытая кнопка или редирект — это удобство, а не защита.
- Чужая запись → **404** (не 403). 401 — не вошёл или токен истёк; 403 — вошёл, но нельзя.

**Авторизация**
- `POST /auth/login` возвращает короткий **access-токен** (JWT, около 15 минут). Передавать в `Authorization: Bearer ...`, хранить **только в памяти**, не в `localStorage`.
- **Refresh-токен** приходит в `httpOnly` cookie, обновление — `POST /auth/refresh`. Токены ротируются и отзываются на сервере.
- При 401 с кодом `token_expired`: один раз вызвать refresh и повторить запрос; не получилось — на экран входа.
- Заблокированный аккаунт получает 403 `account_suspended`.
- Решить в первую неделю: приложение и API под одним сайтом (например `app.example.kz` и `api.example.kz`), иначе cookie и защита от CSRF усложняются.

**ID, время, деньги**
- ID — UUID-строки.
- Время — ISO 8601 в UTC (`2027-01-12T09:00:00Z`). У пользователя есть `timezone` (IANA, например `Asia/Almaty`). Фронтенд только форматирует для показа. **Свободные слоты считает сервер**, математику часовых поясов на клиенте не делаем.
- Деньги — целые числа в минимальных единицах (тиын; 100 тиын = 1 тенге) плюс `currency`. `{"amount_minor": 4000000, "currency": "KZT"}` = 40 000,00 ₸. Фронтенд только форматирует и **ничего не считает** (цены, комиссии, остатки).

**Ошибки** всегда в одном формате: `{"error": {"code": "...", "message": "...", "details": {}}}`

| HTTP | Коды |
|---|---|
| 400 | `validation_error` (в `details` — поля) |
| 401 | `unauthorized`, `token_expired` |
| 403 | `forbidden`, `account_suspended`, `verification_required` |
| 404 | `not_found` |
| 409 | `slot_unavailable`, `no_lessons_left`, `subscription_inactive`, `already_subscribed`, `already_booked_intro`, `duplicate_request`, `legal_hold` |
| 422 | `outside_booking_window`, `outside_join_window`, `consent_required` |
| 429 | `rate_limited` (заголовок `Retry-After`) |

**Списки:** ответ `{"items": [...], "next_cursor": "..." | null}`; параметры `cursor` и `limit` (по умолчанию 20, максимум 50).

**Идемпотентность:** `POST /student/me/checkout` и `POST /student/me/lessons` требуют заголовок `Idempotency-Key` (новый UUID на каждое действие пользователя; создавать при открытии экрана подтверждения, не при каждом клике). Повтор с тем же ключом возвращает прежний результат и не создаёт дубль.

**Приватность**
- Email и телефон другого человека не отдаются **никогда**.
- Эксперту студент виден только как `display_name` + ступень обучения и класс. Студенту эксперт — имя, фото, профессиональные данные.
- В отзывах нет имён студентов.
- Токены и персональные данные не писать в консоль и аналитику.

**Неизвестный статус** в ответе — показывать нейтральную подпись, а не падать.

---

## 3. Модель данных (кратко, справочно)

Везде: UUID, `created_at`/`updated_at` в UTC, деньги — `bigint` в минимальных единицах, статусы — строки. База и хранилище файлов размещаются в Казахстане (персональные данные).

| Таблица | Поля |
|---|---|
| `users` | `id`, `role` (`student`/`expert`), `email`?, `phone`?, `password_hash`, `status` (`pending_verification`/`active`/`suspended`/`deleted`), `timezone`, `locale` (`kk`/`ru`/`en`) |
| `student_profiles` | `user_id`, `full_name` (приватно), `display_name`, `date_of_birth`, `education_stage` (`school`/`college`/`university`), `grade_or_year`, `guardian_name`, `guardian_phone`, `guardian_email` (обязательны до 18 лет) |
| `consents` | `user_id`, `type` (`terms`/`privacy`/`recording`), `lesson_id`? (только для записи урока), `granted_by` (`self`/`guardian`), `text_version`, `granted_at`, `withdrawn_at` |
| `professions` | `id`, `slug`, `title`, `translations`, `is_active` |
| `expert_profiles` | `user_id`, `full_name` (приватно), `display_name`, `photo_url`, `headline`, `description`, `education` (текст), `years_experience`, `languages[]`, `status` (`approved`/`suspended`), `rating_avg`, `rating_count` |
| `expert_professions` | `expert_id`, `profession_id` — все профессии, по которым эксперт подтверждён |
| `availability_rules` | `expert_id`, `weekday`, `start_time`, `end_time` (в часовом поясе эксперта) |
| `availability_exceptions` | `expert_id`, `start_at`, `end_at`, `kind` (`time_off`/`extra_slot`) |
| `plans` | `id`, `name`, `period_days`, `lessons_included`, `lesson_minutes`, `price_minor`, `currency`, `is_active` |
| `subscriptions` | `id`, `student_id`, `expert_id`, `plan_id`, `status`, `lessons_total`, `price_minor` и `commission_bps` (копируются из тарифа и настроек в момент покупки), `starts_at`, `ends_at` |
| `lessons` | `id`, `student_id`, `expert_id`, `subscription_id`? (пусто у бесплатного), `kind` (`intro`/`regular`), `start_at`, `end_at`, `status`, `video_mode` (`platform`/`zoom`), `zoom_join_url`?, `room_id`, `student_connected_seconds`, `expert_connected_seconds` |
| `payments` | `id`, `student_id`, `subscription_id`, `amount_minor`, `currency`, `status`, `is_mock`, `checkout_url`, `expires_at`, `paid_at` |
| `lesson_settlements` | `lesson_id`, `expert_id`, `gross_minor`, `commission_minor`, `expert_share_minor` |
| `materials` | `id`, `expert_id`, `title`, `kind` (`file`/`link`), `file_key`/`url`, `mime_type`, `size_bytes` |
| `material_shares` | `material_id`, `student_id` |
| `reviews` | `id`, `lesson_id` (один отзыв на урок), `student_id`, `expert_id`, `rating` (1–5), `text`?, `status` (`visible`/`hidden`) |
| `issues` | `id`, `reporter_id`, `category` (`safety`/`conduct`/`quality`/`payment`/`refund`/`technical`/`other`), `lesson_id`?, `subject_user_id`?, `description`, `status` (`open`/`in_review`/`resolved`/`dismissed`) |
| `recordings` | `id`, `lesson_id`, `student_id`, `status` (`recording`/`finalizing`/`ready`/`partial`/`failed`/`deleted`), `duration_s`, `retention_until` |

**Правило для email/телефона:** должен быть заполнен хотя бы один из двух, второй может быть пустым; каждый уникален, если задан. Перед сохранением значения нормализуются (email — в нижний регистр, телефон — в формат E.164), иначе один человек получит два аккаунта.

---

## 4. API

Пути указаны относительно `/api/v1`.

### 4.1 Аккаунт и вход (стабильность: высокая)

| Эндпоинт | Доступ | Описание |
|---|---|---|
| `POST /auth/register/student` | Public | `full_name`, `display_name`, `email` и/или `phone` (хотя бы одно), `password`, `date_of_birth`, `education_stage`, `grade_or_year`, `timezone`, `locale`, `consents[]`, `guardian{...}` (обязательно до 18 лет). Нет согласий — 422 `consent_required` |
| `POST /auth/verify`, `POST /auth/verify/resend` | Public | Код из письма. SMS-подтверждение телефона в MVP не делаем [Q-10] |
| `POST /auth/login` | Public | `identifier` (email или телефон), `password` |
| `POST /auth/refresh`, `POST /auth/logout` | cookie / Auth | |
| `POST /auth/password/forgot`, `POST /auth/password/reset` | Public | Ответ одинаков, есть аккаунт или нет |
| `GET /me` | Auth | `id`, `role`, `status`, `display_name`, `timezone`, `locale`; для студента `is_minor`. Вызывать после входа и при загрузке страницы, чтобы выбрать нужный раздел приложения |
| `GET /config` | Public | `{"payments_mode": "mock"}` — по нему показываем метку «Тестовая оплата» |

### 4.2 Публичный каталог (стабильность: высокая)

| Эндпоинт | Доступ | Описание |
|---|---|---|
| `GET /professions` | Public | Активные профессии |
| `GET /experts` | Public | Только `approved`. Фильтры: `profession` (slug), `language`, `min_years`, `min_rating`, `q` (поиск по тексту), `available_from` и `available_to` (есть свободный слот в диапазоне), `sort` (`rating`/`experience`/`soonest`), `cursor`, `limit`. Элемент — карточка эксперта |
| `GET /professions/{slug}/experts` | Public | То же, что `/experts?profession=slug` |
| `GET /experts/{id}` | Public | Публичный профиль и сводка рейтинга |
| `GET /experts/{id}/slots` | Auth | `from`, `to` (до 14 дней), `kind` (`intro`/`regular`). Свободные слоты в UTC |
| `GET /experts/{id}/reviews` | Auth | `rating`, `text`, `created_at`, `student_label` вида «Студент, 11 класс». Без имён |
| `GET /plans` | Public | Активные тарифы |

### 4.3 Студент (стабильность: средняя)

| Эндпоинт | Доступ | Описание |
|---|---|---|
| `GET`, `PUT /student/me/profile` | Student | Имена, ступень, класс, часовой пояс, язык |
| `GET /student/me/lessons` | Student | `status`, `from`, `to`, `cursor`. `from`/`to` — для календаря |
| `POST /student/me/lessons` | Student | `Idempotency-Key`. `expert_id`, `start_at`, `kind`, `subscription_id` (для `regular`). Ошибки: 409 `slot_unavailable`, `no_lessons_left`, `already_booked_intro`, `subscription_inactive`; 422 `outside_booking_window` |
| `GET /student/me/subscriptions`, `GET /student/me/subscriptions/{id}` | Student | С расчётными счётчиками (см. пример). Детальный запрос опрашиваем после оплаты |
| `POST /student/me/checkout` | Student | `Idempotency-Key`. `plan_id`, `expert_id`. 409 `already_subscribed`, если с этим экспертом уже есть активная подписка |
| `GET /student/me/payments` | Student | История платежей, у тестовых `is_mock: true` |
| `GET /student/me/materials` | Student | Материалы, которыми поделились эксперты |
| `GET /materials/{id}/download` | Auth | Короткоживущая ссылка на скачивание |
| `POST /student/me/reviews` | Student | `lesson_id`, `rating`, `text`?. Только для проведённых уроков |
| `POST /me/issues`, `GET /me/issues` | Auth | `category`, `description`, `lesson_id`?. Доступно и студентам, и экспертам. Разбор жалоб в MVP вручную, вне продукта [Q-11] |

**Запись урока** (только студент; подробный контракт будет отдельным документом)

| Эндпоинт | Описание |
|---|---|
| `POST /lessons/{id}/recording` | Согласие `{granted_by}` → `{recording_id}`. Без согласия записи нет |
| `POST /recordings/{id}/slice-url` | URL для загрузки очередного куска записи |
| `POST /recordings/{id}/stop` | Конец записи |
| `GET /student/me/recordings`, `GET /recordings/{id}/playback` | Список и короткоживущая ссылка на просмотр |
| `DELETE /recordings/{id}` | 409 `legal_hold`, если на урок подана жалоба |

### 4.4 Уроки (оба участника) - WEBRTC как основная технология, переход на зум - доступен всегда через кнопку. При проектировании webrtc скрипта, ЧЕТКО обозначь, что тебе нужно для продолжения и ЖДИ ответа - адреса turn и stun серверов, а также sw3 хранилища. api запрос -> определение, стоит ли у этого урока запись - если да, весь урок транслируются пакетами в sw3 на стороне ученика,  никогда не на стороне эксперта. только у ученика есть кнопки начать запись. в личном кабинете, перед уроком -> кнопка включить запись -> terms and conditions со всеми аспектами безопасности и хранения данных. если студенту больше 18-ти, turn сервер не нужен(изначальное использование для скрытия ip адресов несовершеннолетних). signaling сервер построен на вебсокетах 

Видят и вызывают только двое участников урока, остальным — 404.

| Эндпоинт | Описание |
|---|---|
| `GET /lessons/{id}` | Содержит `can_join`, `join_opens_at`, `cancel_policy` (чтобы предупредить студента до отмены) |
| `POST /lessons/{id}/cancel` | `reason`. В ответе — вернулся ли урок в тариф |
| `POST /lessons/{id}/reschedule` | `new_start_at`. Те же проверки, что при брони |
| `POST /lessons/{id}/join` | Только в окне входа вокруг времени урока (иначе 422 `outside_join_window`). Платформа: `{mode, signaling_url, ticket, expires_in, ice_servers, ice_transport_policy, role, credentials_expire_at, zoom_join_url}`. Zoom: `{mode: "zoom", join_url}`. Если в уроке несовершеннолетний, `ice_transport_policy` = `relay`; применять **как есть** |

### 4.5 Эксперт (стабильность: средняя; доступ Expert)

| Эндпоинт | Описание |
|---|---|
| `GET`, `PUT /expert/me/profile` | Заголовок, описание, образование, языки, профессии |
| `GET`, `PUT /expert/me/availability` | Недельные правила; `PUT` заменяет все |
| `POST /expert/me/availability/exceptions`, `DELETE .../{id}` | Отпуск или дополнительный слот |
| `GET /expert/me/lessons` | Календарь эксперта (параметры как у студента) |
| `GET /expert/me/students`, `GET /expert/me/students/{student_id}` | Только свои студенты: `display_name`, ступень, класс, подписка и уроки **с этим экспертом**. Без контактов; нет связи — 404 |
| `GET`, `POST /expert/me/materials`, `DELETE .../{id}` | Файл: запросить `POST /expert/me/materials/upload-url`, загрузить напрямую, подтвердить `POST` |
| `PUT /expert/me/materials/{id}/shares` | `student_ids[]` — заменяет список |
| `GET /expert/me/reviews` | Свои отзывы |
| `GET /expert/me/earnings`, `GET /expert/me/earnings/lessons` | Заработок (раздел 7) |
| `POST /lessons/{id}/cancel` | Отмена экспертом всегда возвращает урок студенту |

### 4.6 Примеры ответов

**Вход**
```json
{ "access_token": "eyJ...", "token_type": "bearer", "expires_in": 900,
  "user": { "id": "0193...", "role": "student", "status": "active", "display_name": "Айгерим" } }
```

**Карточка эксперта**
```json
{ "id": "0193...", "display_name": "Данияр С.", "photo_url": "https://.../p.jpg",
  "headline": "Backend-разработчик, 9 лет в финтехе",
  "professions": [ { "slug": "software-engineer", "title": "Разработчик ПО" } ],
  "years_experience": 9, "languages": ["ru", "kk"],
  "rating_avg": 4.8, "rating_count": 23, "next_available_at": "2027-01-12T09:00:00Z" }
```

**Подписка**
```json
{ "id": "0193...", "status": "active",
  "expert": { "id": "0193...", "display_name": "Данияр С." },
  "plan": { "id": "0193...", "name": "Месяц, 4 урока" },
  "price": { "amount_minor": 4000000, "currency": "KZT" },
  "lessons_total": 4, "lessons_used": 1, "lessons_scheduled": 1, "lessons_remaining": 2,
  "starts_at": "2027-01-05T10:00:00Z", "ends_at": "2027-02-04T10:00:00Z",
  "next_lesson_at": "2027-01-14T09:00:00Z" }
```
`lessons_remaining` — сколько уроков **ещё можно забронировать**: всего минус проведённые минус уже назначенные.

**Урок**
```json
{ "id": "0193...", "kind": "regular", "status": "scheduled",
  "start_at": "2027-01-14T09:00:00Z", "end_at": "2027-01-14T09:45:00Z",
  "expert": { "id": "0193...", "display_name": "Данияр С." },
  "student": { "display_name": "Айгерим" },
  "video_mode": "platform", "can_join": false, "join_opens_at": "2027-01-14T08:50:00Z",
  "cancel_policy": { "free_cancel_until": "2027-01-13T09:00:00Z", "would_forfeit_lesson_now": false } }
```

---

## 5. Что именно не меняется, когда появятся реальные платежи

Контракт API из раздела 4 рассчитан так, чтобы переход на реального провайдера **не менял фронтенд**, кроме двух вещей (см. раздел 6). Поэтому мок повторяет настоящий сценарий: создание заказа → переход на страницу оплаты → возврат → ожидание подтверждения.

---

## 6. Оплата в MVP: мок

Реальных платежей в MVP нет. Режим задаётся на сервере (`payments_mode`: `mock` или `live`), фронтенд узнаёт его через `GET /config`.

**Сценарий в моке (тот же, что будет с реальным провайдером)**
1. `POST /student/me/checkout` с `Idempotency-Key` возвращает
   `{"subscription_id", "payment_id", "status": "pending_payment", "is_mock": true, "checkout_url": "/mock-pay/<payment_id>", "expires_at"}`.
2. Фронтенд перенаправляет на `checkout_url`. В моке это **страница фронтенда** `/mock-pay/:payment_id`: название тарифа, эксперт, сумма и три кнопки — «Оплата прошла», «Оплата не прошла», «Отмена». Заметная метка **«Тестовая оплата — деньги не списываются»**. Полей для карты не делаем вообще.
3. Кнопки вызывают `POST /mock-payments/{payment_id}/resolve` с телом `{"outcome": "succeeded" | "failed" | "cancelled"}`. Доступ: Student, только владелец платежа; в режиме `live` эндпоинта нет (404). Сервер выполняет ту же логику, что позже выполнит по сигналу от провайдера:
   - `succeeded` → платёж оплачен, подписка `active`, `starts_at` = сейчас, `ends_at` = сейчас + `period_days`;
   - `failed` / `cancelled` → платёж закрыт, подписка `cancelled`.
   Повторный вызов или истёкший платёж → 409.
4. Страница возврата `/payment/return?subscription_id=...` опрашивает `GET /student/me/subscriptions/{id}` каждые 2–3 секунды до 60 секунд (в моке ответ почти мгновенный, но код опроса работает так же, как с реальным провайдером):
   - `active` → «Забронируйте уроки»;
   - всё ещё `pending_payment` → «Платёж ещё подтверждается, проверьте раздел платежей». **Успех никогда не показываем только потому, что пользователь вернулся на страницу.**

**Метки:** при `payments_mode = "mock"` показывать «Тест» рядом с ценой на экране подтверждения и в истории платежей (поле `is_mock`).

**Вспомогательный эндпоинт только для тестов (режим `mock`)**
`POST /mock/lessons/{id}/complete` (участник урока) помечает урок проведённым. Это нужно, чтобы показать отзыв и заработок эксперта без настоящего видеоурока.

**Что меняется при переходе на реального провайдера**
1. `checkout_url` ведёт на страницу провайдера, а не на `/mock-pay/...`.
2. Страница `/mock-pay` и эндпоинты `/mock-payments/...` и `/mock/...` удаляются.
Опрос подписки, статусы, идемпотентность, экраны и тексты ошибок остаются прежними.

**Тестовые сценарии для демонстрации**
1. Успешная оплата → подписка активна → можно бронировать.
2. Неуспех и отмена → подписка не появляется, студент может попробовать снова.
3. Двойной клик на «Оплатить» → одна покупка (идемпотентность).
4. Закрыть вкладку на странице оплаты и вернуться → «Платёж ещё подтверждается».
5. Повторная покупка у того же эксперта при активной подписке → 409 `already_subscribed`.
6. Бронь по тарифу без активной подписки → 409 `subscription_inactive`.

**Не входит в MVP:** возвраты (студент подаёт жалобу категории `refund`, решение вручную), автопродление, купоны.

---

## 7. Уроки, заработок и параметры (заглушки)

**Что происходит с уроком** (решает сервер; интерфейс только показывает)

| Итог урока | Урок списан с тарифа? | Эксперту начисляется? |
|---|---|---|
| Проведён: оба были на связи не меньше 15 минут | Да | Да |
| Студент не пришёл | Да | Да |
| Студент отменил за 24 часа и более | Нет, вернулся в тариф | Нет |
| Студент отменил позже | Да | Да |
| Эксперт отменил или не пришёл | Нет, вернулся в тариф | Нет |
| Технический сбой (по записям соединения урок фактически не состоялся) | Нет, вернулся в тариф | Нет |
| Бесплатный ознакомительный урок | Не относится к тарифу | Нет (в MVP) |

**Заработок эксперта.** После каждого проведённого урока сервер записывает долю: стоимость урока = цена тарифа ÷ число уроков; комиссия компании — заглушка 30 %; остальное — эксперту. Экран эксперта: `GET /expert/me/earnings` → `{"currency", "total_earned_minor", "lessons_count"}`; `GET /expert/me/earnings/lessons` → список по урокам (`gross`, `commission`, `expert_share`). **Выплат в MVP нет**; на экране показываем только «Начислено» и пометку «Выплаты пока не реализованы». Все суммы в MVP тестовые.

**Доход компании** документируется так: сумма `commission_minor` по таблице `lesson_settlements`, плюс сумма успешных платежей. Для команды готовое SQL-представление `v_company_earnings_monthly` (месяц, оплачено студентами, комиссия). Интерфейса нет, смотрит команда в базе.

**Параметры по умолчанию (заглушки):** комиссия 30 %; бесплатная отмена за 24 часа; окно входа на урок ±10 минут; минимум на связи 15 минут; минимальный срок до брони 2 часа; не более 2 переносов урока.

---

## 8. Статусы

- **Подписка:** `pending_payment` → `active` или `cancelled`; `active` → `expired`.
- **Платёж:** `created` → `pending` → `succeeded` / `failed` / `cancelled`.
- **Урок:** `scheduled` → `in_progress` → `completed` или `failed_technical`; из `scheduled` также `cancelled_by_student`, `cancelled_by_expert`, `no_show_student`, `no_show_expert`.
- **Жалоба:** `open` → `in_review` → `resolved` / `dismissed`.
- **Запись:** `recording` → `finalizing` → `ready` (или `partial`, `failed`); `deleted`.
- **Профиль эксперта:** `approved` ↔ `suspended`.

---

## 9. Сценарии фронтенда

1. **Регистрация студента:** форма → согласия → блок опекуна, если младше 18 → код из письма → вход → `GET /me` → раздел студента.
2. **Поиск и бесплатный урок:** `GET /professions` → `GET /experts` с фильтрами → страница эксперта → `GET /experts/{id}/slots?kind=intro` → экран подтверждения (здесь создаём `Idempotency-Key`) → `POST /student/me/lessons`. При 409 `slot_unavailable` обновить слоты с понятным сообщением.
3. **Вход на урок:** кнопка «Войти» активна, когда `can_join = true` → `POST /lessons/{id}/join` → видеокомната с теми настройками, что вернул сервер.
4. **Покупка тарифа:** раздел 6.
5. **Отмена и перенос:** перед подтверждением прочитать `cancel_policy`; если `would_forfeit_lesson_now = true`, показать предупреждение.
6. **После урока:** предложить отзыв; после бесплатного — тарифы.
7. **Экраны эксперта:** вход → недельное расписание и исключения → календарь уроков → студенты → материалы → заработок.


