# INTERFACE.md — видеоурок и запись: контракт для фронтенда

Документ для разработчика или агента, который пишет клиент. Описывает **реализованное** поведение сервера. Правила обозначены ключевыми словами: **ОБЯЗАН**, **ЗАПРЕЩЕНО**, **МОЖНО**.

## 0. Как пользоваться документом

- **Приоритет источников.** Этот файл описывает код как он есть. Если он расходится с `WEBRTC.md` (спецификация) или `API-SCHEMAS.md` (общий API), прав этот файл. Если расходится с кодом сервера, прав код; расхождение — ошибка документа, о ней нужно сообщить.
- **Машиночитаемые схемы REST:** `GET /openapi.json` (в корне сервера, не под `/api/v1`). WebSocket в OpenAPI не описан: его контракт — раздел 4.
- **Типы.** Типы TypeScript в разделах 3–5 можно копировать в код как есть.
- **Порядок работы.** Перед изменением клиента прочитать разделы 1, 2 и раздел нужной функции. После изменения прогнать сценарии раздела 8.
- **Чего здесь нет.** Общие правила API (авторизация, refresh-токены, пагинация) — `API-SCHEMAS.md`, раздел 2. Причины архитектурных решений — `WEBRTC.md`.

## 1. Константы

| Имя | Значение | Где действует |
|---|---|---|
| `API_BASE` | `/api/v1` | Все REST-запросы |
| `JOIN_WINDOW` | 10 мин до `start_at` … 10 мин после `end_at` | `join`, WebSocket, `slice-url` |
| `TICKET_TTL` | 30 с, одноразовый | `ticket` из `join` |
| `WS_IDLE_TIMEOUT` | 60 с без сообщений от клиента → закрытие 4408 | WebSocket |
| `WS_PING_INTERVAL` | 20 с (рекомендуется) | Клиент шлёт `ping` |
| `WS_RATE_LIMIT` | 120 сообщений за окно 60 с → закрытие 4429 | WebSocket, от клиента |
| `WS_MAX_MESSAGE` | 65 536 байт UTF-8 → закрытие 1009 | WebSocket, от клиента |
| `LESSON_ENDING` | за 300 с до `end_at` | Сообщение `lesson-ending` |
| `STATS_INTERVAL` | 15 с (рекомендуется) | Клиент шлёт `stats` |
| `RECORDER_TIMESLICE` | 10 000 мс (рекомендуется) | `MediaRecorder.start()` |
| `SLICE_URL_TTL` | 300 с | URL из `slice-url` |
| `SLICE_INDEX_MAX` | 999 | `index` |
| `SLICE_PART_MAX` | 9 999 999 999 999 | `part` |
| `SLICE_CONTENT_TYPE` | `video/webm` | Заголовок `PUT` |
| `PLAYBACK_URL_TTL` | 3600 с | URL из `playback` |

## 2. Общие правила REST

- Заголовок: `Authorization: Bearer <access-токен>`.
- Ошибка всегда: `{"error": {"code": string, "message": string, "details": object}}`. Ветвиться **ОБЯЗАН** по `status` и `error.code`, не по `message`.
- Время — ISO 8601 UTC с `Z`. ID — UUID-строки.

```ts
type ApiError = { error: { code: string; message: string; details: Record<string, unknown> } };
```

| Статус / code | Действие клиента |
|---|---|
| 401 `token_expired` | Один раз `POST /auth/refresh`, повторить запрос; снова 401 — экран входа |
| 401 `unauthorized` | Экран входа |
| 403 `account_suspended` | Экран блокировки |
| 403 `forbidden` | Действие запрещено для этой роли или состояния; не повторять |
| 404 `not_found` | Объекта нет или он чужой; не повторять |
| 422 | Нарушено правило (см. эндпоинт); не повторять без изменения условий |
| 500 `internal_error`, сеть | Повтор с паузой 1, 2, 4… до 30 с |

## 3. Вход в урок

### `POST /lessons/{lesson_id}/join`

Кто: студент или эксперт этого урока. Тела нет.

```ts
type IceServer = { urls: string | string[]; username?: string; credential?: string };

type JoinPlatform = {
  mode: "platform";
  signaling_url: string;
  ticket: string;
  expires_in: number;
  role: "student" | "expert";
  ice_transport_policy: "relay" | "all";
  ice_servers: IceServer[];
  credentials_expire_at: string | null;
  zoom_join_url: string | null;
};
type JoinZoom = { mode: "zoom"; join_url: string };
type JoinResponse = JoinPlatform | JoinZoom;
```

| Ответ | Действие |
|---|---|
| 200 `mode: "zoom"` | Открыть `join_url`. Остальные разделы не применяются |
| 200 `mode: "platform"` | Раздел 4 |
| 404 | Урок не найден или чужой |
| 422 `outside_join_window` | Вне окна входа или урок отменён/завершён. Кнопку входа показывать по `can_join` из `GET /lessons/{id}` |
| 500 | TURN не настроен на сервере; повтор с паузой, затем предложить Zoom |

Правила:
1. `ice_servers` и `ice_transport_policy` **ОБЯЗАН** передать в `new RTCPeerConnection({ iceServers, iceTransportPolicy })` без изменений. **ЗАПРЕЩЕНО** фильтровать серверы или менять политику. `relay` означает урок с несовершеннолетним.
2. `ticket` **ОБЯЗАН** использовать сразу и один раз. Каждое новое подключение WebSocket — новый `join`.
3. `credentials_expire_at === null` — данные TURN не истекают. Если задано: до этого времени выполнить `join` → `pc.setConfiguration(...)` → `pc.restartIce()`.
4. `zoom_join_url !== null` — показывать кнопку «Перейти в Zoom» при проблемах со связью.
5. **ЗАПРЕЩЕНО** писать `ticket`, `credential` и токены в консоль, аналитику и URL страницы.

## 4. Сигнальный WebSocket

Подключение: `new WebSocket(signaling_url + "?ticket=" + encodeURIComponent(ticket))`. Только текстовые кадры, каждый — один JSON-объект.

### 4.1 Сообщения клиента

```ts
type ClientMessage =
  | { type: "ready" }
  | { type: "offer" | "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit | null }
  | { type: "pc-state"; state: RTCPeerConnectionState }
  | { type: "media-state"; audio: boolean; video: boolean }
  | { type: "recording-state"; on: boolean }
  | { type: "stats"; rtt_ms?: number; loss_pct?: number; candidate_type?: "host" | "srflx" | "relay"; audio_only?: boolean }
  | { type: "ping" }
  | { type: "bye" };
```

| type | Что делает сервер |
|---|---|
| `offer`, `answer`, `ice`, `pc-state`, `media-state` | Пересылает собеседнику без изменений |
| `recording-state` | Пересылает, если отправил студент; эксперту отвечает `error` `forbidden` |
| `ready` | Не пересылает; когда оба готовы, шлёт обоим `start` |
| `stats` | Пишет в лог, не пересылает |
| `ping` | Отвечает `pong`, сохраняет время на связи |
| `bye` | Шлёт собеседнику `peer-left` `bye`, закрывает соединение 1000 |
| любой другой | Отвечает `error` `validation_error`, соединение остаётся |

В уроке с несовершеннолетним сервер выбрасывает `ice`, у которых в строке `candidate` нет ` typ relay`.

### 4.2 Сообщения сервера

```ts
type ServerMessage =
  | { type: "welcome"; role: "student" | "expert"; polite: boolean; peer_present: boolean;
      lesson: { start_at: string; end_at: string }; server_time: string }
  | { type: "peer-joined" }
  | { type: "peer-left"; reason: "bye" | "disconnected" }
  | { type: "start" }
  | { type: "offer" | "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit | null }
  | { type: "pc-state"; state: RTCPeerConnectionState }
  | { type: "media-state"; audio: boolean; video: boolean }
  | { type: "recording-state"; on: boolean }
  | { type: "lesson-ending"; seconds_left: number }
  | { type: "pong" }
  | { type: "error"; code: "validation_error" | "forbidden"; message: string };
```

Сообщения от собеседника приходят в том виде, в каком он их отправил. Неизвестный `type` клиент **ОБЯЗАН** игнорировать, а не падать.

### 4.3 Обязательное поведение клиента

1. **R1 — новое соединение на каждый вход.** На **каждый** `welcome` и **каждый** `peer-joined` клиент **ОБЯЗАН**: закрыть текущий `RTCPeerConnection` (если есть), создать новый, отправить `ready`. Сервер сбрасывает готовность обеих сторон при каждом входе в комнату; без повторного `ready` `start` не придёт.
2. **R2 — треки только по `start`.** Добавлять треки по `start`, и только если у текущего `pc` ещё нет отправителей (`pc.getSenders().length === 0`). Локальный `MediaStream` переиспользовать; **ЗАПРЕЩЕНО** заново вызывать `getUserMedia` при пересоздании `pc`.
3. **R3 — perfect negotiation.** `polite` брать из `welcome` (студент `true`, эксперт `false`).
4. **R4 — `pc-state`.** Отправлять на каждое `connectionstatechange`. Время урока сервер считает от `connected` до любого другого состояния или разрыва; оно влияет на зачёт урока.
5. **R5 — `ping`** раз в 20 с, пока сокет открыт.
6. **R6 — `addIceCandidate`** оборачивать в `try/catch` и игнорировать ошибку: после пересоздания `pc` могут прийти кандидаты старого соединения.
7. **R7 — `media-state`** отправлять при каждом включении или выключении микрофона и камеры.
8. **R8 — `recording-state`** отправляет только студент, при старте и остановке записи (раздел 5).
9. **R9 — выход:** `bye` → `track.stop()` для всех локальных треков → `pc.close()` → `ws.close()`.

### 4.4 Коды закрытия → действие

| Код | Причина | Действие | Переподключаться |
|---|---|---|---|
| 1000 | После собственного `bye` | Ничего | Нет |
| 4401 | Билет недействителен, использован или истёк | `join` → новый сокет | Да, сразу |
| 4403 | Origin не совпадает с `FRONTEND_URL` сервера | Ошибка конфигурации | Нет |
| 4408 | 60 с без сообщений | `join` → новый сокет; проверить таймер `ping` | Да |
| 4409 | Тот же пользователь открыл урок в другой вкладке | Показать «Урок открыт в другой вкладке» | Нет |
| 4410 | Урок закончился, отменён или окно входа закрыто | Экран «Урок завершён» | Нет |
| 4429 | Больше 120 сообщений за минуту | `join` → новый сокет | Да, через 5 с |
| 1009 | Сообщение больше 64 КБ | Ошибка клиента | Нет |
| 1006, 1011, 1012, прочие | Сеть, ошибка или перезапуск сервера | `join` → новый сокет | Да, паузы 1, 2, 4… до 30 с |

Если `join` при переподключении вернул 4xx (например, 422 после конца урока), переподключение прекратить. После 30 с без восстановления связи предложить Zoom, если `zoom_join_url !== null`.

### 4.5 Состояния клиента

```
IDLE --join()--> JOINING --200 platform--> CONNECTING --open--> WAIT_WELCOME
WAIT_WELCOME --welcome--> renew()+ready --> WAIT_START
WAIT_START --start--> addTracks --> NEGOTIATING --pc connected--> IN_CALL
любое --peer-joined--> renew()+ready --> WAIT_START
любое --peer-left--> PEER_AWAY (показать «Собеседник отключился», ждать peer-joined)
любое --close--> таблица 4.4
IN_CALL --pc failed--> pc.restartIce()
```

### 4.6 Эталонная реализация

`api.post` здесь и в разделе 5 — обёртка: при успехе возвращает JSON, иначе бросает ошибку с полем `status`; refresh при 401 `token_expired` делает сама.

```js
export async function joinLesson({ api, lessonId, localStream, onRemoteStream, onEvent }) {
  let pc = null, ws = null, polite = false, makingOffer = false, ignoreOffer = false;
  let pingTimer = null, retry = 0, closedByUser = false;
  const send = (m) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));

  function renew(j) {
    pc?.close();
    pc = new RTCPeerConnection({ iceServers: j.ice_servers, iceTransportPolicy: j.ice_transport_policy });
    pc.onicecandidate = (e) => send({ type: "ice", candidate: e.candidate ? e.candidate.toJSON() : null });
    pc.onconnectionstatechange = () => {
      send({ type: "pc-state", state: pc.connectionState });
      if (pc.connectionState === "failed") pc.restartIce();
    };
    pc.ontrack = (e) => onRemoteStream(e.streams[0]);
    pc.onnegotiationneeded = async () => {
      makingOffer = true;
      try {
        await pc.setLocalDescription();
        send({ type: pc.localDescription.type, sdp: pc.localDescription.sdp });
      } finally { makingOffer = false; }
    };
    send({ type: "ready" });
  }

  function reconnect(delay) {
    setTimeout(() => connect().catch((e) =>
      e.status >= 400 && e.status < 500
        ? onEvent({ type: "closed", status: e.status })
        : reconnect(Math.min(1000 * 2 ** retry++, 30000))), delay);
  }

  async function connect() {
    const j = await api.post(`/lessons/${lessonId}/join`);
    if (j.mode === "zoom") return onEvent({ type: "zoom", url: j.join_url });
    ws = new WebSocket(`${j.signaling_url}?ticket=${encodeURIComponent(j.ticket)}`);
    ws.onopen = () => { retry = 0; pingTimer = setInterval(() => send({ type: "ping" }), 20000); };
    ws.onmessage = async ({ data }) => {
      const m = JSON.parse(data);
      switch (m.type) {
        case "welcome": polite = m.polite; renew(j); break;
        case "peer-joined": renew(j); break;
        case "start":
          if (pc.getSenders().length === 0) localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
          break;
        case "offer": case "answer": {
          const collision = m.type === "offer" && (makingOffer || pc.signalingState !== "stable");
          ignoreOffer = !polite && collision;
          if (ignoreOffer) return;
          await pc.setRemoteDescription({ type: m.type, sdp: m.sdp });
          if (m.type === "offer") {
            await pc.setLocalDescription();
            send({ type: "answer", sdp: pc.localDescription.sdp });
          }
          break;
        }
        case "ice": try { await pc.addIceCandidate(m.candidate); } catch {} break;
        default: onEvent(m);
      }
    };
    ws.onclose = (e) => {
      clearInterval(pingTimer);
      if (closedByUser || [1000, 4403, 4409, 4410, 1009].includes(e.code)) return onEvent({ type: "closed", code: e.code });
      reconnect(e.code === 4401 ? 0 : e.code === 4429 ? 5000 : Math.min(1000 * 2 ** retry++, 30000));
    };
  }

  await connect();
  return {
    send,
    leave() {
      closedByUser = true;
      send({ type: "bye" });
      localStream.getTracks().forEach((t) => t.stop());
      pc?.close();
      ws?.close();
    },
  };
}
```

## 5. Запись урока

Записывает только студент, после согласия. Одна запись на урок: после `stop` новую начать нельзя.

### 5.1 Эндпоинты

```ts
type RecordingStatus = "recording" | "finalizing" | "ready" | "partial" | "failed" | "deleted";
type Recording = {
  id: string; lesson_id: string; status: RecordingStatus; duration_s: number | null;
  retention_until: string | null; created_at: string;
};
type SliceUrl = { url: string; content_type: "video/webm"; expires_in: number };
type Playback = { url: string; expires_in: number };
```

| Метод и путь | Тело | Успех | Ошибки |
|---|---|---|---|
| `POST /lessons/{lesson_id}/recording` | `{ granted_by: "self" \| "guardian" }` (`guardian`, если студенту меньше 18) | 201 `{ recording_id }`; повтор возвращает ту же запись | 403 урок закончился или вызвал не студент; 404; 422 `consent_required` (`details.granted_by` — нужное значение) |
| `POST /recordings/{id}/slice-url` | `{ part: number, index: number }` | 200 `SliceUrl` | 400 `part`/`index` вне диапазона; 403 запись остановлена, урок вне окна или вызвал не студент; 404 |
| `PUT <SliceUrl.url>` | тело куска, заголовок `Content-Type: video/webm` | 200 | 403 — истёк URL или неверный `Content-Type` |
| `POST /recordings/{id}/stop` | — | 202 `Recording` (`finalizing`); повтор возвращает текущее состояние | 403 не студент; 404 |
| `GET /student/me/recordings?cursor=&limit=` | — | 200 `{ items: Recording[], next_cursor: string \| null }` | — |
| `GET /recordings/{id}/playback` | — | 200 `Playback` | 403 не студент; 404 не `ready`/`partial`, удалена, срок хранения истёк или чужая |
| `DELETE /recordings/{id}` | — | 204 | 404; 409 `legal_hold` (по уроку открыта жалоба) |

### 5.2 Правила кусков

1. **`part`** — `Date.now()` в момент создания `MediaRecorder`. Каждый новый `MediaRecorder` (перезагрузка, смена устройства) **ОБЯЗАН** получить новый `part`.
2. **`index`** — 0, 1, 2… внутри одного `part`, без пропусков, не больше 999.
3. Кусок `index = 0` содержит заголовок файла. Потерян он — теряется весь `part`, запись станет `partial`.
4. Куски отправлять строго по порядку. Повтор того же `part`/`index` перезаписывает кусок; это безопасно.
5. Заголовок `Content-Type` в `PUT` **ОБЯЗАН** совпадать с `content_type` из ответа.
6. Неотправленные куски держать в памяти до успешного `PUT`.

| Ошибка | Действие |
|---|---|
| `slice-url` 401 `token_expired` | refresh → повтор |
| `slice-url` 403 / 404 | Прекратить запись, вызвать `stop`, показать «Запись остановлена» |
| `PUT` 403 | Запросить новый `slice-url` для того же `part`/`index`, повторить |
| Сеть, 5xx | Повтор с паузой 2 с, тот же кусок |

### 5.3 Статусы

| status | Значение | Действие клиента |
|---|---|---|
| `recording` | Идёт запись | Индикатор «Идёт запись» виден постоянно |
| `finalizing` | Сервер склеивает куски | Опрашивать список раз в 10 с |
| `ready` | Готово | Можно смотреть |
| `partial` | Готово, часть потеряна | Можно смотреть, показать пометку |
| `failed` | Склеить не удалось | Показать ошибку; смотреть нельзя |

Если вкладку закрыли без `stop`, сервер сам завершит запись после окончания окна входа.

### 5.4 Эталонная реализация

Записываются видео эксперта и смешанный звук (микрофон студента + звук эксперта).

```js
export function startRecording({ api, recordingId, remoteStream, localStream, signal }) {
  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  for (const s of [remoteStream, localStream]) {
    if (s.getAudioTracks().length) ctx.createMediaStreamSource(s).connect(dest);
  }
  const stream = new MediaStream([...remoteStream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    .find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, { mimeType });
  const part = Date.now();
  const queue = [];
  let index = 0, draining = null, dead = false;

  async function upload({ index, blob }) {
    for (;;) {
      try {
        const s = await api.post(`/recordings/${recordingId}/slice-url`, { part, index });
        const r = await fetch(s.url, { method: "PUT", body: blob, headers: { "Content-Type": s.content_type } });
        if (r.ok) return;
      } catch (e) {
        if (e.status === 403 || e.status === 404) { dead = true; return; }
      }
      await new Promise((ok) => setTimeout(ok, 2000));
    }
  }
  async function drain() {
    while (queue.length && !dead) { await upload(queue[0]); queue.shift(); }
    draining = null;
  }

  recorder.ondataavailable = (e) => {
    if (!e.data.size) return;
    queue.push({ index: index++, blob: e.data });
    draining ??= drain();
  };
  recorder.start(10000);
  signal.send({ type: "recording-state", on: true });

  return {
    async stop() {
      const stopped = new Promise((ok) => (recorder.onstop = ok));
      recorder.stop();
      await stopped;
      while (draining) await draining;
      await api.post(`/recordings/${recordingId}/stop`);
      signal.send({ type: "recording-state", on: false });
      ctx.close();
    },
  };
}
```

### 5.5 Просмотр

`GET /recordings/{id}/playback` → `url` поставить в `<video src controls>`. Ссылка живёт час. Если воспроизведение или перемотка упали с сетевой ошибкой, запросить ссылку заново и восстановить `currentTime`.

## 6. Что сервер не делает

- Не разбирает SDP и не знает, видят ли участники друг друга.
- Не принимает куски записи через себя: браузер отправляет их напрямую в хранилище.
- Не продлевает `ticket` и не принимает его повторно.
- Не присылает `start` повторно без новых `ready` от обоих.

## 7. Требования к окружению

| Требование | Без него |
|---|---|
| HTTPS у фронтенда | Нет доступа к камере и микрофону |
| Origin фронтенда равен `FRONTEND_URL` сервера (схема, хост, порт, без `/` в конце) | WebSocket закрывается 4403 |
| CORS бакета: `PUT` с заголовком `Content-Type` для origin фронтенда | Браузер не отправит куски. **Пока не настроено** |
| Целевые браузеры: Chrome, Edge, Firefox (десктоп), Chrome на Android | Safari и iOS не проверялись |

## 8. Приёмочные сценарии

Каждый сценарий — отдельный тест клиента или ручная проверка, с обязательным ожидаемым результатом.

| # | Сценарий | Ожидание |
|---|---|---|
| A1 | Студент входит первым, эксперт через минуту | Оба получают ровно один `start`, видео идёт |
| A2 | Оба входят одновременно | То же |
| A3 | Эксперт перезагружает страницу посреди урока | Студент получает `peer-left` `disconnected`, затем `peer-joined`; оба пересоздают `pc`; видео восстанавливается |
| A4 | У студента падает только WebSocket | Клиент делает `join` и переподключается; видео прерывается на 1–2 с и восстанавливается |
| A5 | Студент открывает урок во второй вкладке | Первая вкладка закрыта с 4409 и не переподключается |
| A6 | Урок с несовершеннолетним | `iceTransportPolicy = "relay"` у обоих; в `chrome://webrtc-internals` выбранная пара кандидатов типа `relay` |
| A7 | Соединение висит до `end_at + 10 мин` | За 5 мин до конца пришёл `lesson-ending`; затем закрытие 4410 и экран «Урок завершён» |
| A8 | Выход через кнопку | Собеседник получает `peer-left` `bye`; индикатор камеры гаснет |
| R1 | Запись 1 минуту, затем `stop` | ~6 кусков `PUT` по 200; `stop` → 202 `finalizing`; затем статус `ready`; `playback` играет ~60 с |
| R2 | Перезагрузка страницы во время записи, запись продолжена | Новый `part`; итог `ready`, длительность — сумма двух частей |
| R3 | Сеть пропала на 30 с во время записи | Куски копятся в памяти и уходят после восстановления; итог `ready` |
| R4 | Эксперт отправляет `recording-state` | Ответ `error` `forbidden`; у студента ничего не меняется |
| R5 | Повторный `POST /recording` после `stop` | Возвращает ту же запись; `slice-url` → 403 |
