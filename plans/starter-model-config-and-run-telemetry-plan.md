# План: конфигурация моделей/провайдеров и телеметрия прогонов

> **Статус: этап 0 (preflight и спайк B1) завершён 2026-12-16; этап A завершён (A1–A6); этап B: B1–B5 выполнены (2026-12-16); C–E не начаты.**
> Источники требований: [`docs/starter-todo-model-config-and-run-telemetry.md`](../docs/starter-todo-model-config-and-run-telemetry.md),
> [`docs/model-lab-idea.md`](../docs/model-lab-idea.md),
> [`docs/roadmap.md`](../docs/roadmap.md).
> План живёт в `plans/` корня стартера; по завершении переносится в `plans/archive/`.
> Этапы: **A → B → C → D → E**; D (UI) в v1 отложен. A и C частично параллельны, B зависит от A.

## 1. Зафиксированные решения пользователя

| Вопрос | Решение |
|---|---|
| Объём v1 | **A + B + C + E**; UI-сводка usage (D1) и пикер модели (D2) — отдельной итерацией |
| Выбор модели в UI | **Пикера нет.** Выбор через registry/env/API (submit config/context); задокументировать |
| Единица выбора | **Только именованный профиль**, покрывающий все роли; per-role overrides — позже |
| Run vs HITL | **Один логический run** на пользовательский вопрос, включая все resume; внутри — сегменты/шаги |
| Контент телеметрии | По умолчанию **`preview`** (метаданные + обрезанные превью); `metadata` и `full` — опционально; редакция секретов всегда |
| JSONL и retention | JSONL **opt-in** по пути из env; ротации/очистки в стартере нет (ответственность оператора/lab) |
| Cost | **Не считаем в стартере**: только сырой usage от провайдера; стоимость — забота lab |
| Логический run = вопрос к агенту | Новый вопрос в том же thread — новый `runId` (тот же `threadId`); resume после interrupt — тот же `runId` |

## 2. Данные телеметрии, отображение и хранение (v1)

### 2.1. Что собираем на один вопрос

| Группа | Состав | `metadata` | `preview` (default) | `full` |
|---|---|---|---|---|
| Идентификаторы | `schemaVersion`, `runId`, `segmentId`, `segmentIndex`, `threadId`, graph/assistant id | да | да | да |
| Модель | выбранный `profileId` + resolved `provider`/`model` по ролям (agent, structured, vision, transcription) | да | да | да |
| Время/статус | старт/конец run и сегмента, `durationMs`, статус `success/error/interrupted/cancelled`, признак HITL-паузы | да | да | да |
| Сообщение пользователя | текст + метаданные вложений (`id`, имя, MIME/kind, размер) | длина/счётчики | превью текста (лимит ≈300–500 символов, настраиваемый), метаданные вложений | полный текст, метаданные вложений |
| Шаги агента | последовательность шагов/нод, subagent-вызовы, длительность | имена + тайминги | + превью | полные |
| LLM-вызовы | роль, provider/model, тайминг, статус, `finish_reason`, streaming | метаданные | превью входа/выхода (system prompt — только длина/пометка) | полные тексты |
| Usage | на вызов: input/output/total, cache read/write, reasoning tokens (если провайдер вернул); агрегаты; отсутствующие поля опускаются, не нули | числа | числа | числа |
| Инструменты | имя, call id, статус `ok/error/timeout`, длительность, счётчик | метаданные; для `fetch_*` — страницы, `truncated`, извлечённые символы, формат, размер | + превью аргументов/результата | полные аргументы/результат |
| Аудио/транскрипция | модель, длительность, usage (`seconds`, `totalTokens`), язык/длительность аудио | метаданные | + превью транскрипта | полный транскрипт |
| Vision | модель, тайминг, токены | метаданные | + превью задачи/ответа | полные |
| HITL | тип interrupt, `actionRequests` (имя + аргументы), решение (`approve/edit/reject`), `editedAction` | метаданные | превью аргументов/решения | полные |
| Ошибки | этап, код/тип, сообщение | код/тип | сообщение обрезано и отредактировано; без стека и путей | сообщение; без стека/env |
| Политика контента | `contentMode`, лимит превью, признак/счётчик редакции | да | да | да |

Не собираем никогда: API-ключи, `Authorization`/cookie/service-token, заголовки запросов; бинарные вложения и base64; cost; email/личность; стек ошибок с путями; env.

### 2.2. Где отображается (v1)

- **Нигде в веб-интерфейсе стартера.** D1/D2 отложены.
- **Консоль/лог агента** (терминал `dev:agent`, логи деплоя): структурированные JSON-строки (базовый sink).
- **JSONL-файл** (opt-in): просмотр через `tail`/`jq`/редактор.
- **LangSmith** — только если включён отдельно; телеметрия от него не зависит.
- Позже: компактная строка под сообщением в чате (D1); дерево шагов — в lab.

### 2.3. Где хранится (v1)

- Стартер **не хранит** историю прогонов: нет БД, каталога, `localStorage`, API чтения логов.
- Console sink — stdout процесса; хранение по политике хоста/лог-платформы.
- JSONL sink — файл на хосте агента по env-пути (например, `./.data/run-logs.jsonl`, в `.gitignore`); без ротации. На serverless/LangSmith-деплое локальная ФС эфемерна — документировать; для продакшена остаётся console или внешний sink (lab).
- Checkpoint LangGraph хранит **только** корреляцию и числовые агрегаты (`runId`, `modelSelection`, счётчики, `telemetryState` без превью/контента). Превью и события пишутся в sink по сегментам и связываются по `runId`.
- Вложения остаются в существующем хранилище web (`/api/uploads`, `.data`/Blob) и в телеметрию не копируются.
- Lab (позже) сам читает JSONL/подключает свой sink и хранит у себя; код lab в `apps/` не попадает.

### 2.4. Контракт JSONL (эскиз, уточняется в C1)

- Одна строка = один зафиксированный **сегмент** логического run: `schemaVersion: 1`, `runId`, `segmentId`, `segmentIndex`, `threadId`, `profileId`, `models`, `status`, timestamps/`durationMs`, `events[]`, `usage` (сегмента и накопленный итог), `tools` (счётчики), `contentMode`, `redactions`.
- Логический run собирается группировкой строк по `runId` (сегменты по `segmentIndex`). Каждая строка валидна сама по себе, включая `interrupted`/`error`/`cancelled`.
- Секреты редактируются до записи в любой режим; бинарные данные не пишутся.

## 3. Технические вводные и инварианты

- Проверено в установленных версиях (`@langchain/langgraph` ^1.7.5, `deepagents` ^1.17.0):
  - `createDeepAgent` принимает `contextSchema` (не персистится) и `stateSchema` (персистится в checkpoint); `model` — статический параметр конструктора;
  - LangGraph экспортирует `Runtime` (`context`/`configurable`), `getConfig`, `getCurrentTaskInput`; инструменты получают runtime вторым аргументом.
- Текущее состояние: `apps/agent/src/models/models.ts` — модульные синглтоны `model`, `structured_model` (в коде не используется, только экспорт/тест), `getVisionModel()`; `services/transcription.ts` читает env и хардкодит OpenRouter STT; `tools/fetch_audio.ts`/`fetch_image.ts` импортируют конкретные адаптеры на уровне модуля; `agent.ts` экспортирует один статический граф, `langgraph.json` → `./src/agent.ts:agent`.
- Инварианты:
  - никакого глобального mutable-состояния «текущая модель»; параллельные run с разными профилями изолированы;
  - `langgraph.json` и id графа `agent` сохраняются; env-only установка работает без изменений;
  - портативные `*.tool.ts` не читают env и не импортируют адаптеры; зависимости — через порты/composition root;
  - HITL-контракт `stream.submit(null, { command: { resume: value } })` и `editedAction` не меняются;
  - `deep-agent-config` и визуальный дизайн web не трогаем; web в v1 практически не меняется;
  - только `apps/agent` (и документация/точечно web docs); без lab-кода и lab-зависимостей; правки не должны ухудшать upstream-sync diff;
  - секреты только в env; в реестре и клиентских данных их нет.

## 4. Этапы и чеклист

### 0. Preflight и спайк B1 (обязательный gate перед B)

- [x] **0.1** Зафиксировать базовую линию: `npm run verify` из корня зелёный; записать версии пакетов.
- [x] **0.2** Спайк на установленных SDK: подтвердить способ per-run выбора модели в одном статическом графе `createDeepAgent` без глобального состояния (кандидаты: middleware `wrapModelCall`, читающий профиль из state/context; обёртка модели; runtime-aware фабрики инструментов). Проверить, что `context`/`configurable` доходят из LangGraph SDK `submit`/`stream` до узлов и инструментов, и что выбор переживает resume.
- [x] **0.3** Записать вывод спайка в этот план (раздел «Реализация B1») и выбрать механизм; если механизм не найден — остановиться и согласовать альтернативу (например, отдельный graph-factory/assistant per profile), не начиная B.

#### Реализация B1 (вывод спайка 0.2–0.3)

- **0.1 Базовая линия (2026-12-16).** `npm run verify` из корня зелёный: web — format/lint/typecheck, 9 файлов / 96 тестов, `next build`; agent — typecheck, 17 файлов / 228 тестов. Версии: Node 24.13.1; агент — `@langchain/core` 1.4.1, `@langchain/langgraph` 1.7.5, `@langchain/openrouter` 0.4.25, `deepagents` 1.17.0, `langchain` 1.6.6, `@langchain/langgraph-sdk` 1.17.0; web — Next 16.5.1, React 19.1.0, `@langchain/langgraph-sdk` 1.17.0.
- **0.2 Спайк (временные файлы удалены; в рабочем дереве остался только этот план).** Проверено на фейковых chat-моделях без сетевых вызовов:
  1. **In-process (`createDeepAgent` + `createMiddleware`, `MemorySaver`).** В `stateSchema` добавлен персистируемый `profileId`, в `contextSchema` — `requestedProfile`. `beforeAgent` читает `runtime.context?.requestedProfile ?? runtime.configurable?.requestedProfile`, отклоняет несовпадение с уже сохранённым `state.profileId` и возвращает `{ profileId }`. `wrapModelCall` выбирает модель из замыкания middleware по `request.state.profileId` и передаёт `handler({ ...request, model })`. Инструмент получает `runtime` вторым аргументом и видит `runtime.state`, `runtime.context`, `runtime.configurable`. Подтверждено: первый run с `context` или `configurable` выбирает профиль `b`; параллельные run с `a` и `b` не смешиваются; повторный run в том же thread без `context` сохраняет `b`; смена профиля в существующем thread отклоняется; `interrupt()` в инструменте + resume через `Command({ resume: "yes" })` сохраняет профиль `b` и следующую модель `b`.
  2. **Транспорт (`@langchain/langgraph-sdk` `client.runs.stream` → локальный `langgraph dev`, временный граф `spike`, порт 2025, auth отключён).** `context: { requestedProfile: "b" }` и `config: { configurable: { requestedProfile: "b" } }` доходят до middleware и инструмента; `contextProfile`/`configurableProfile` видны в tool runtime. `interrupt()` + resume через `{ input: null, command: { resume: "yes" } }` сохраняет профиль `b`: инструмент возвращает `approved:yes:b`, финальный ответ даёт модель `b`; следующий run в том же thread без `context`/`config` остаётся на `b`.
- **0.3 Выбранный механизм для B.** Один статический граф `createDeepAgent`: `wrapModelCall` в middleware подменяет модель на invocation по `request.state.profileId`; `profileId` (и resolved-модели по ролям для B3.2) хранятся в персистируемой `stateSchema`, а `context`/`configurable` используются только как вход для первичной валидации/выбора. `context` не персистится и может отсутствовать на resume, поэтому источник истины после старта thread — состояние checkpoint. Никакого глобального mutable-состояния «текущая модель» нет: модели/порты разрешаются composition root и передаются в замыкание middleware/инструментов; инструменты читают профиль из `runtime.state` (а не из модульных синглтонов).
- **Ограничения спайка и что покрыть в B.** Проверена только основная модель агента; не проверялись subagents, vision/transcription-роли, реальные OpenRouter-модели и production-конфигурация `langgraph.json` (проверка — в B5). `model` у `createDeepAgent` остаётся статическим параметром конструктора, поэтому B1 должен гарантировать, что `wrapModelCall` применяется ко всем путям вызова модели и что env-only/default-профиль даёт прежнее поведение. `resume` без `context` работает только при чтении профиля из состояния — это обязательный инвариант B1/B3.

### A. Реестр моделей/провайдеров

#### Решения по схеме реестра (согласованы 2026-12-16, A1.1)

- **Capabilities:** фиксированный словарь `chat | structured | vision | transcription` (у записи минимум одна, без дублей).
- **Провайдер:** `provider` — literal-union, сейчас только `openrouter`; позже расширяется добавлением значения.
- **Роль → capability:** `agent → chat`, `structured → structured`, `vision → vision`, `transcription → transcription` (константа `ROLE_REQUIRED_CAPABILITY`).
- **Обязательные роли:** в профиле обязательна только роль `agent`. `structured`/`vision`/`transcription` опциональны: отсутствие роли — штатное состояние, а не ошибка загрузки; ошибка возникает лениво при использовании роли/инструмента (A4.2, с сохранением текущих сообщений и кодов для `VISION_MODEL`/`AUDIO_TRANSCRIPTION_MODEL`).
- **`default` из env (A2.1):** записи `agent`/`structured` есть всегда (code fallback); `vision`/`transcription` добавляются только при непустом env, иначе роль в профиле отсутствует; загрузка реестра и старт графа не падают.
- **Несоответствие capability:** роль, назначенная на запись без нужной capability, — ошибка валидации реестра (A1.3/A4.1), не тихая подмена и не ленивая ошибка.
- **`params`:** типизированные `temperature?` и `provider.sort?` (маппятся адаптером OpenRouter в `temperature` и `modelKwargs.provider`, сохраняя текущее поведение).
- **`schemaVersion`:** `z.literal(1)`.
- **Границы:** A1.1 — форма (Zod-схема и типы); A1.3 — кросс-проверки (дубли id, битые/отключённые ссылки, capability роли).
- **Реализация A1.2:** `apps/agent/src/models/builtin.ts` — `buildDefaultProfile(env)` (записи `default-agent`, `default-structured`, при наличии env — `default-vision`, `default-transcription`; env тримится, пустые значения = не задано) и `createBuiltinRegistry(env)` с проверенным именованным профилем `example` (`deepseek-flash` chat+vision, `gpt-oss-20b` chat+structured, `qwen3-asr` transcription).
- **Реализация A2 (precedence, зафиксировано 2026-12-16):** выбор профиля в `apps/agent/src/models/resolve.ts`: явно переданный `requestedProfile` → env `AGENT_MODEL_PROFILE` → профиль `default`. Пустые/пробельные значения считаются незаданными. Env-переменные моделей (`AGENT_MODEL`, `STRUCTURED_MODEL`, `VISION_MODEL`, `AUDIO_TRANSCRIPTION_MODEL`) влияют только на профиль `default`; именованные профили используют статические id моделей. Неизвестный профиль — `ModelProfileError` со списком доступных. Отсутствующая роль/запись без capability — `ModelRoleError` при вызове `resolveRoleRecord` (лениво, не при загрузке реестра); сохранение исторических сообщений/кодов инструментов `fetch_image`/`fetch_audio` — в A4.2. До B1 рантайм по-прежнему использует legacy `models.ts`.

- [x] **A1.1** Добавить Zod-схему реестра (`apps/agent/src/models/registry.ts`): запись модели (`id`, `provider`, `model`, `capabilities`, `enabled`, optional `params`), профиль (id + ссылки на записи по ролям `agent`/`structured`/`vision`/`transcription`), версия схемы.
- [x] **A1.2** Встроенные записи/профили в коде агента (TS-модуль; web в v1 список не получает): `default` (собирается из env) и минимум один пример именованного профиля; capabilities должны соответствовать реальным возможностям моделей.
- [x] **A1.3** Валидировать реестр при загрузке: дубли id, ссылки на отсутствующие/отключённые записи, отсутствие обязательных ролей — понятные ошибки.
- [x] **A2.1** Реализовать разрешение `default`-профиля из env с сохранением текущего поведения: `AGENT_MODEL` (fallback `deepseek/deepseek-v4.1-flash-1017`, `temperature: 0`, `provider.sort = "price"`), `STRUCTURED_MODEL` (fallback `openai/gpt-oss-20b`), `VISION_MODEL` (без дефолта, ленивая ошибка), `AUDIO_TRANSCRIPTION_MODEL` (без дефолта, ленивая ошибка).
- [x] **A2.2** Зафиксировать и задокументировать precedence: явно выбранный профиль → env для `default` → code fallback. Новый env для выбора профиля по умолчанию (предлагается `AGENT_MODEL_PROFILE`) — задокументировать.
- [x] **A2.3** Тесты матрицы precedence: env-only; env + named profile; неполный env; пустые/пробельные значения; ленивые ошибки vision/transcription.
- [x] **A3.1** Ввести порты провайдера: построение chat/vision/structured модели и transcriber из записи реестра + учётных данных; адаптер OpenRouter (`ChatOpenRouter` kwargs, STT HTTP) вынести за порт. (`src/models/provider.ts`, `src/providers/openrouter.ts`.)
- [x] **A3.2** Composition root: сборка моделей/транскрибера под выбранный профиль; `fetch_audio.ts`/`fetch_image.ts` перестают импортировать конкретные адаптеры на уровне модуля; портативные `fetch_audio.tool.ts`/`fetch_image.tool.ts` не читают env и принимают порты как сейчас. (Исправлено 2026-12-16: composition roots разрешают runtime по persisted `profileId` из tool runtime state, а не по env на уровне модуля.)
- [x] **A3.3** Сохранить экспорт `structured_model`/роль `structured` для обратной совместимости (сейчас в коде не используется) — через реестр, не через отдельный синглтон. (`models.ts` оставлен как legacy-фасад через composition, в пути исполнения графа не используется.)
- [x] **A4.1** Серверная валидация выбора: неизвестный/отключённый профиль или запись отклоняются с понятной ошибкой; проверка соответствия capability роли/инструменту. (Неизвестный persisted `profileId` даёт `ModelProfileError`, тихого fallback на `default` нет.)
- [x] **A4.2** Ленивые ошибки инструментов: профиль без `vision` → понятная ошибка `fetch_image`; без `transcription` → понятная ошибка `fetch_audio` (коды ошибок не ломать).
- [x] **A5.1** Секреты: ключи только из env в composition root; в реестре/логах/ошибках ключей нет.
- [x] **A6.1** Юнит-тесты: парсинг схемы, precedence, unknown/disabled id, capabilities, сборка адаптеров без сетевых вызовов.
- [x] **A6.2** Обновить env-таблицы в `README.md`, `apps/agent/README.md`, `apps/web/docs/configuration.md` (новые env и precedence).

### B. Runtime-выбор модели и фиксация на thread

#### Реализация B1 (вывод спайка 0.2, подтверждено 2026-12-16)
- Один статический граф `createDeepAgent`: `wrapModelCall` в middleware подменяет модель на invocation по `request.state.profileId`.
- `profileId` (и resolved-модели по ролям для B3.2) хранятся в персистируемом `stateSchema` (checkpoint).
- `contextSchema` (`requestedProfile`) используется только как вход для первичной валидации/выбора в `beforeAgent`.
- Никакого глобального mutable-состояния «текущая модель» нет: модели/порты разрешаются composition root и передаются в замыкание middleware; инструменты читают профиль из `runtime.state`.

- [x] **B1.1** Убрать модульные синглтоны `model`/`getVisionModel` из пути исполнения; модель и инструменты разрешаются на invocation по выбранному профилю (механизм из спайка 0.2).
- [x] **B1.2** Перенести `agent.ts` на runtime-контекст/состояние: один статический экспорт `agent` в `langgraph.json`; профиль и resolved-модели по ролям — в персистируемом состоянии/метаданных; контекст запроса — только входная валидация.
- [x] **B2.1** Выбор — именованный профиль; per-role overrides не поддерживаются. Отсутствующая capability роли даёт явную ошибку (как сейчас для vision/transcription), а не тихую подмену.
- [x] **B3.1** Зафиксировать семантику thread: профиль задаётся при создании thread/run, сохраняется; явно переданный другой профиль в существующем thread отклоняется; resume без профиля использует сохранённый; новый вопрос в thread продолжает сохранённый профиль; другой профиль = новый thread/run.
- [x] **B3.2** В метаданных/состоянии хранить `profileId` и resolved `provider`/`model` по ролям для отладки/lab.

#### Реализация B4-B5 и исправления после ревизии (2026-12-17)
- `agent.ts` создаёт базовую модель через composition root (`loadProfileRuntime(process.env)`), а не строку `"placeholder"`: runtime-smoke показал, что `createDeepAgent` с произвольной строкой падает при первом вызове модели (`Unable to infer model provider`). `wrapModelCall` по-прежнему подменяет модель на профиль thread.
- `composition.ts`: `createProfileRuntimeResolver` (ленивый кэш, `ModelProfileError` на неизвестный/отключённый профиль, без fallback на `default`) и `readProfileIdFromRuntime`.
- `fetch_image.ts`/`fetch_audio.ts` разрешают vision/transcription по persisted `profileId` из tool runtime state; портативные `*.tool.ts` пробрасывают runtime в порты (`VisionModelFactory`, `Transcriber` принимают опциональный runtime).
- Единая схема контекста в `models/agent-schema.ts` (`ModelProfileContextSchema`, `readRequestedProfile`, `validateProfileConsistency`); middleware принимает `context.requestedProfile` и fallback `config.configurable.requestedProfile`.
- Тесты: 278 (composition resolver/readProfileId, configurable, неизвестный persisted профиль, проброс runtime в `fetch_image`/`fetch_audio`). Smoke: dev:agent + dev:web, default/`example`, follow-up, отказ смены профиля mid-thread, вложения `.md` + PNG в `example`.

#### Реализация B1-B3 (2026-12-16)
- `apps/agent/src/middleware/model-profile.ts` — middleware `createModelProfileMiddleware`:
  - `stateSchema: ModelProfileState` (persisted: `profileId`, `resolvedModels`)
  - `contextSchema: ModelProfileContextSchema` (ephemeral: `requestedProfile`)
  - `beforeAgent`: инициализирует `profileId` + `resolvedModels` из env/context; валидирует смену профиля mid-thread
  - `wrapModelCall`: подменяет `request.model` на `profileRuntime.createChatModel("agent")`
- `apps/agent/src/models/agent-schema.ts` — `ModelProfileState` (StateSchema), `ModelProfileContextSchema` (Zod), `buildInitialProfileState`
- `apps/agent/src/agent.ts` — статический экспорт `agent` с middleware, `stateSchema`, `contextSchema`
- `apps/agent/src/agent-profile.test.ts` — 14 тестов: default/env/profile precedence, mid-thread rejection, HITL resume, parallel threads, resolvedModels persistence

- [x] **B4.1** Web v1 не меняем (пикера нет). Проверить, что `useStream`/`stream.submit` не ломаются при отсутствии выбора и что API-клиент может передать профиль через submit config/context; при необходимости — только типы/хелпер, без UI и без изменения `deep-agent-config`. (Проверено по типам установленного `@langchain/langgraph-sdk` 1.17.0: `SubmitOptions` содержит `context` и `config`; web-код не менялся.)
- [x] **B4.2** Задокументировать способ выбора профиля через API/context, env по умолчанию и отсутствие UI-пикера. (`README.md`, `apps/agent/README.md`, `apps/web/docs/configuration.md`; middleware принимает `context.requestedProfile` и fallback `config.configurable.requestedProfile`.)
- [x] **B5.1** Тесты: два параллельных run с разными профилями не смешиваются; unknown/disabled профиль отклонён; resume сохраняет модель; env-only сценарий даёт прежнее поведение; повторный вызов с другим профилем в том же thread отклонён. (Добавлены тесты на `configurable`, неизвестный persisted профиль без fallback и проброс runtime с `profileId` в `fetch_image`/`fetch_audio`; 278 тестов.)
- [x] **B5.2** Runtime smoke в dev-серверах: обычный чат, вложения (`fetch_image`/`fetch_audio`/`fetch_pdf`/`fetch_text`/`fetch_docx`), HITL approve/edit; визуально поведение не изменилось. (2026-12-17: `dev:agent` + `dev:web`; default-env и `context.requestedProfile: "example"` дают ответ; follow-up сохраняет `example`; смена профиля в том же thread отклонена; вложение `.md` + PNG в thread `example` прочитаны `fetch_text`/`fetch_image` и модель ответила по маркеру. HITL-тула/интеррапта в агенте нет — HITL-контракт покрыт юнит-тестом resume; UI-код не менялся.)

### C. Телеметрия прогонов

- [ ] **C1.1** Добавить `apps/agent/src/telemetry/schema.ts`: Zod-схема v1 (`RunSegmentRecord`/`RunRecord`-представление, поля из §2.1), версия, строгая валидация, сериализация; типы только из схемы.
- [ ] **C1.2** Зафиксировать контракт HITL: один логический `runId` на пользовательский вопрос; resume — следующий `segmentId` с тем же `runId`; `interrupted`/`error`/`cancelled` — валидные частичные записи; новый вопрос в thread — новый `runId`.
- [ ] **C1.3** События контракта: agent step, LLM call, tool call/result, transcription call, vision call, HITL interrupt/resume, error, cancellation; единые поля `type`, `at`, `durationMs`, `status`.
- [ ] **C2.1** Сбор LLM usage/метаданных: callback metadata (`usage_metadata`, response metadata), streaming финальные чанки, vision/structured вызовы; отсутствующий usage опускается; ошибки провайдера фиксируются без падения run.
- [ ] **C2.2** Сбор инструментов: обёртка/таймеры по tool call id, статусы/таймауты, аргументы/результаты по content mode; не ломать текущие результаты инструментов для LLM.
- [ ] **C2.3** Сбор transcription usage на уровне адаптера/порта (сейчас `fetch_audio.tool.ts` usage теряет); модель, `seconds`, `totalTokens`, длительность.
- [ ] **C2.4** Сбор HITL: interrupt payload (action requests), resume-решения/editedAction, ожидание между сегментами; отменённый/оборванный stream и оставшийся pending interrupt дают валидную частичную запись.
- [ ] **C2.5** Проверить фактические формы событий/колбэков на LangGraph Dev и (если доступно) на deployed LangSmith endpoint; зафиксировать различия/фолбэки в коде и тестах-фикстурах.
- [ ] **C3.1** Порт `RunLogSink` и реализация console JSON (структурированная строка на сегмент/итог); ошибки sink логируются и никогда не ломают/не задерживают run (best-effort).
- [ ] **C3.2** JSONL sink: opt-in по env-пути, append-only, создание каталога, валидная строка на запись, без ротации; путь по умолчанию выключен.
- [ ] **C3.3** Конфигурация телеметрии: env для sink/пути, `contentMode` (default `preview`), лимит превью; документировать в env-таблицах.
- [ ] **C4.1** Политика контента `metadata`/`preview`/`full` (default `preview`): обрезка текстов, отсутствие бинарников/base64, system prompt не в preview/full? (в full допустим с редакцией), ограничение размеров.
- [ ] **C4.2** Редакция секретов до записи: API-ключи (`sk-…`, `lsv2_…`), `Bearer`/Authorization, cookie/service-token, query-параметры с ключами; рекурсивная санитизация всех строковых полей; счётчик редакций.
- [ ] **C4.3** Проверить, что `full` включается только явным opt-in; предупреждение в доках.
- [ ] **C5.1** Тесты: валидация схемы; маппинг fixture-событий (success, tool error, provider error, timeout, cancelled, interrupt+resume); JSONL round-trip; частичные записи валидны; sink failure не влияет на run.
- [ ] **C5.2** Secret-leak тесты: ключи/токены/cookie не появляются в console/JSONL ни в одном режиме.
- [ ] **C5.3** Проверить, что телеметрия не дублирует контент в checkpoint state и не добавляет лишних вызовов провайдера.

### D. Минимальный UI (отложено на следующую итерацию)

- [ ] **D1 (позже)** Компактная сводка model/tokens/duration/error под сообщением — отдельный план/итерация.
- [ ] **D2 (позже)** Пикер профиля в UI (и способ получения allowlist web-приложением от отдельного agent-деплоя) — отдельный план/итерация.
- [ ] **D3 (инвариант, проверить в v1)** HITL-контракт, `deep-agent-config` и текущий визуальный дизайн не изменены.

### E. Документация, совместимость, проверка

- [ ] **E1.1** Обновить `README.md`, `apps/agent/README.md`, `apps/web/docs/configuration.md` (env, профили, precedence, телеметрия, content mode, JSONL, ограничения serverless).
- [ ] **E1.2** Обновить `docs/roadmap.md` (матрица расширений, ссылка на этот план и статус).
- [ ] **E1.3** Зафиксировать в `docs/starter-todo-model-config-and-run-telemetry.md` (или новом статусном блоке) что v1 реализует A+B+C+E, а D1/D2 отложены.
- [ ] **E2.1** Проверить env-only обратную совместимость: существующий `.env` без новых переменных запускает агента и чат как раньше.
- [ ] **E2.2** Прогнать `npm --prefix apps/agent run typecheck`, `npm --prefix apps/agent test`, затем `npm run verify` из корня — всё зелёное.
- [ ] **E2.3** Runtime smoke в запущенных `dev:web`/`dev:agent` (через next-dev-loop/MCP): обычный чат, вложения, HITL, один run с телеметрией в консоли и с опциональным JSONL.
- [ ] **E3.1** Топология: изменения только в `apps/agent` (плюс документация/точечно web docs); нет lab-терминов/зависимостей; релизный экспорт не затронут до отдельного решения о версии.
- [ ] **E4.1** Отметить риски и меры: дрейф SDK-API (спайк + фикстуры), связка с формами stream-событий (адаптер событий), случайное cross-run состояние (тесты параллельных run), лишняя задержка/вызовы (best-effort sink), чувствительные данные (preview default + редакция + тесты), рост upstream-diff (минимум правок UI).

## 5. Проверка и определение готовности

- [ ] Критерии этапа A: реестр и precedence покрыты тестами, env-only установка работает, секретов в реестре нет.
- [ ] Критерии этапа B: два параллельных профиля изолированы, смена профиля в thread отклонена, resume сохраняет модель, HITL и UI не сломаны.
- [ ] Критерии этапа C: валидный v1-контракт, частичные записи при interrupt/error/cancel, JSONL round-trip, secret-leak тесты, sink не влияет на run.
- [ ] Критерии этапа E: документация обновлена, `npm run verify` зелёный, smoke в dev-серверах подтверждён.
- [ ] После выполнения: перенести план в `plans/archive/` и обновить статусы в `docs/roadmap.md`.

## 6. Команды проверки

```bash
npm run verify
npm --prefix apps/agent run typecheck
npm --prefix apps/agent test
npm run dev:web
npm run dev:agent
```

## 7. Открытые технические вопросы (решаются в ходе этапов, не требуют решения пользователя)

- ~~Механизм per-run выбора модели в статическом `createDeepAgent` (спайк 0.2) — gate для B.~~ Решён в этапе 0: middleware `wrapModelCall` + персистируемый `profileId` (см. «Реализация B1»).
- Точный способ хранения `modelSelection`/`telemetryState` (stateSchema vs metadata) после спайка; главное — без глобального состояния и без контента в checkpoint.
- Итоговые имена env для профиля/sink/content mode/лимита превью — зафиксировать в A/E и синхронизировать во всех доках.
- Поведение JSONL на serverless/LangSmith-деплое (эфемерная ФС) — только документировать, не эмулировать хранилище.

## 8. Резюме для продолжения в новой сессии (2026-12-16)

### ✅ Выполнено: Этап A (полностью) + Этап B (B1–B5)

**A. Реестр моделей/провайдеров** (`apps/agent/src/models/`):
- `registry.ts` — Zod-схема v1, `validateModelRegistry` (дубли, ссылки, capabilities), `ModelRegistryError`
- `builtin.ts` — `buildDefaultProfile(env)` (fallbacks: `AGENT_MODEL`→`deepseek/...`, `STRUCTURED_MODEL`→`gpt-oss-20b`; vision/transcription только при env), `createBuiltinRegistry(env)` с профилем `example` (4 роли, реальные модели)
- `resolve.ts` — precedence: **explicit `requestedProfile` → `AGENT_MODEL_PROFILE` → `default`**; `resolveRoleRecord` (ленивые ошибки)
- `provider.ts` / `providers/openrouter.ts` / `providers/index.ts` — порт `ModelProviderAdapter` (chat + transcriber), OpenRouter-адаптер с `temperature`/`modelKwargs.provider`
- `composition.ts` — `loadProfileRuntime(env, requestedProfile)` → `ProfileRuntime` (lazy factories), `readProviderCredentials` (secrets только здесь)
- `models.ts` — legacy экспорты через composition (back-compat)
- `fetch_audio.ts` / `fetch_image.ts` — composition roots берут адаптеры из `loadProfileRuntime`
- `.env.example`, `README.md`, `apps/agent/README.md`, `apps/web/docs/configuration.md` — добавлен `AGENT_MODEL_PROFILE`, документирован precedence

**B. Runtime-выбор модели** (`apps/agent/src/`):
- `middleware/model-profile.ts` — `createModelProfileMiddleware`:
  - `stateSchema: ModelProfileState` (persisted: `profileId`, `resolvedModels`)
  - `contextSchema: ModelProfileContextSchema` (ephemeral: `requestedProfile`)
  - `beforeAgent`: init профиля из env/context, валидация смены mid-thread
  - `wrapModelCall`: подменяет `request.model` на `profileRuntime.createChatModel("agent")`
- `models/agent-schema.ts` — `ModelProfileState` (StateSchema), `ModelProfileContextSchema` (Zod), `buildInitialProfileState`
- `agent.ts` — статический `agent` с middleware, `stateSchema`, `contextSchema`
- `agent-profile.test.ts` — 14 тестов: precedence, mid-thread rejection, HITL resume, parallel threads, resolvedModels persistence

### 🔄 Следующие шаги (C → E)

**B4–B5 выполнены 2026-12-17:** профили выбираются через `context.requestedProfile` (fallback `config.configurable`), сохранённый профиль используют и чат, и инструменты `fetch_image`/`fetch_audio`; документация обновлена; runtime smoke пройден. `agent.ts` использует реальную базовую модель (не строку `"placeholder"`).

**C. Телеметрия (следующий этап):**
- `telemetry/schema.ts` — Zod-схема v1 (`RunSegmentRecord`, `RunRecord`)
- `telemetry/collector.ts` — сбор из stream events, callbacks, tool wrappers
- `telemetry/sinks.ts` — `RunLogSink` port, console JSON, JSONL file (opt-in)
- `telemetry/redaction.ts` — content mode (`metadata`/`preview`/`full`), секреты редактируются
- тесты: schema validation, fixture mapping, secret-leak, partial records

### 🔑 Ключевые инварианты (не ломать)
- Один статический граф `agent` в `langgraph.json` — не менять
- Никакого глобального mutable-состояния модели — модели через composition root + middleware
- `profileId` в checkpoint state, `requestedProfile` только в context (не персистится)
- HITL resume contract: `stream.submit(null, { command: { resume: value } })` с `editedAction`
- Секреты только в `readProviderCredentials` / `process.env` — не в реестре/логах/ошибках
- Web v1: `deep-agent-config`, визуальный дизайн, HITL UI — не трогать

### ✅ Команды проверки
```bash
npm run verify                 # полный цикл (web + agent)
npm --prefix apps/agent test   # 278 тестов (включая agent-profile.test.ts и profile-runtime.test.ts)
npm run dev:web && npm run dev:agent  # smoke в dev-серверах
```
