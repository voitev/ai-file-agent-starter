# План (архив): стартер «AI-ассистент с файлами» (deep-agents-ui + deep-agent-server)

> **Статус: план выполнен и перенесён в архив 2026-12-16.** Релиз `v0.1.0` опубликован, публичные витрины обновлены экспортами. Этап 7 (живой деплой) остаётся отложенным/опциональным. Актуальные направления развития — [`docs/roadmap.md`](../../docs/roadmap.md) и [`docs/starter-todo-model-config-and-run-telemetry.md`](../../docs/starter-todo-model-config-and-run-telemetry.md).

Историческая сводка: решения пользователя зафиксированы. Пересмотрено по решению владельца: локальная dev-копия фронта и её история не нужны и выведены из архитектуры; источником `apps/web` является публичный клон. **Этапы 0, 1, 1.5, 2, 3, 4, 5, 6 и 8 выполнены** (отметки с доказательствами — в §4); решением владельца (2026-12-16) публичный стенд не разворачивается, демо показывается локально, **этап 7 отложен/опционален**. План жил в корне стартера и после завершения перенесён в архив (`plans/archive/ai-file-agent-starter-plan.md` в этом репозитории); в backend-репо оставлен stub, устаревшая копия внутри `apps/agent/plans/` удалена. Папка локальной dev-копии решением владельца заморожена: не трогается и не участвует в разработке.

## 1. Зафиксированные решения

| Вопрос | Решение |
|---|---|
| Backend для живого демо | Вариант 1 — деплой агента на LangSmith Agent Server (опционально, отложено: см. решение о публичном стенде) |
| Публичный стенд / живой деплой | **Решением владельца (2026-12-16) публичный стенд не разворачивается; демо показывается в локальном профиле.** Этап 7 переведён в отложенный/опциональный. Причина: LangSmith Agent Server на Cloud требует платный план Plus или выше (на 2026-12-16 — $39/seat/мес, включает 1 маленький serverless Agent Server; бесплатный Developer деплой не поддерживает). Возобновление деплоя — только отдельным решением владельца: Plus либо альтернативный хостинг/уход с LangSmith из §6 |
| Файловое хранилище (MVP) | Адаптер Vercel Blob за существующим интерфейсом `FileStorage`; Supabase/R2/S3 — roadmap |
| Авторизация тестеров | Allowlist email'ов + общий пароль (bcrypt-хэш в env), сессия httpOnly cookie |
| Обязательные типы файлов | **MD и DOCX — обязательно в MVP** и в живом демо: MD — этап 2 (kind `text`), DOCX — этап 3 (новый kind `document`, тул `fetch_docx`), оба этапа выполняются до живого деплоя |
| Структура стартера | Монорепо с копией кода (git subtree import), публичные репозитории — релизные экспорты |
| Публикация `deep-agent-server` | Публикуем сразу (MIT), как проще |
| Имя/путь стартера | `C:\work\voitev\ai-file-agent-starter`, GitHub `voitev/ai-file-agent-starter` (публичный) |
| Источник `apps/web` | Публичный клон `C:\work\!git_deep-agents-ui-public` @ `main` (`a992dc5` — `b3ff596` плюс удаление `dependabot.yml` на этапе 0) — seed для первичного subtree-импорта и рабочая копия для релизных экспортов |
| Dependabot | Только в корне стартера (`/apps/web`, `/apps/agent`). На публичной витрине отключён удалением `.github/dependabot.yml` до seed: кнопки Disable для version updates в UI GitHub не существует, отключение — только удалением файла (официальная документация GitHub) |
| Локальная dev-копия фронта | **Выведена из архитектуры и заморожена решением владельца.** `C:\work\lang_chain lessons\voit_apps\deep-agents-ui` не является ни источником импорта, ни точкой входа upstream, не участвует в разработке; её история не переносится, а сама папка **вообще не трогается** (ни правки, ни архив, ни удаление) до отдельного будущего решения владельца |
| Внешние действия | Выполняет владелец по точным инструкциям ассистента: создание репозиториев на GitHub, push, удаление веток, прочие действия вне локальных рабочих деревьев. Ассистент делает локальную работу (файлы, локальные git-коммиты в стартере, установки, проверки) и так же точно пишет, что и какими командами выполнить снаружи. Секреты в инструкции и отчёты не печатать |
| Синхронизация с upstream | Только ручной аудит diff'ов `langchain-ai/deep-agents-ui` на отдельной ветке стартера с копированием нужных файлов. Merge истории upstream не делается никогда — принятый компромисс в обмен на чистую топологию |
| Архив плана и рабочая папка сессий | Выполненный план заархивирован в `plans/archive/ai-file-agent-starter-plan.md` (репозиторий `ai-file-agent-starter`). Сессии идут **из корня стартера**, не из backend-репо и не из `apps/web`. В backend-репо — только stub-переадресация; устаревшая копия в `apps/agent/plans/` удалена на шаге 0 этапа 1.5 |
| Dev-инструменты (этап 1.5) | Next.js/design скиллы OpenCode, MCP `next-devtools` и корневой `AGENTS.md` — только в корне стартера (`.agents/skills/` + `skills-lock.json`, `opencode.jsonc`), чтобы `subtree split`-экспорты этапов 8 их не уносили в публичные витрины. Скилл `agent-browser` не ставим (дубль глобального MCP `browse`). Impeccable — только фиксация существующих токенов в `apps/web/DESIGN.md`, без редизайна upstream-UI |

## 2. Исходные репозитории (проверено инспекцией)

| Репозиторий | Путь | Состояние |
|---|---|---|
| Фронт (публичный клон, seed) | `C:\work\!git_deep-agents-ui-public` → `github.com/voitev/deep-agents-ui` | Чистое дерево, `main` отслеживает `origin/main`. История `main` — 4 коммита: `9dc192a` Initial → `6f94185` (tag `v0.1.0`) → `b3ff596` bump `eslint-plugin-react-hooks` 7.1.1 → `a992dc5` удаление `.github/dependabot.yml`. Дерево `v0.1.0` совпадает с HEAD локальной dev-копии; `main` впереди неё на `b3ff596` и `a992dc5`. Трекаемых `plans/` и `.opencode/` нет; `examples/demo-agent` ещё присутствует; `dependabot.yml` отсутствует. Все dependabot-ветки на GitHub удалены (сначала две stale от чужого корня `3600413`, затем пять npm-веток от актуальной линии `main`); `git branch -r` — только `origin/main` |
| Фронт (локальная dev-копия, **retired**) | `C:\work\lang_chain lessons\voit_apps\deep-agents-ui` | Ветка `release/starter`, 20 коммитов линейной истории, remote не настроен, HEAD `67a3943`. В рабочем дереве незакоммиченные изменения в 6 файлах; по составу они дублируют коммит `b3ff596` публичного клона, кроме одной строки `.gitignore` (`/PUBLISHING.release-starter.md`). По решению владельца не используется и не чинится |
| Backend (агент с файловыми тулами) | `C:\work\lang_chain lessons\voit_apps\deep-agent-server` | История: `6813585` split → `6e6361a` plan → `d6ccb37` этап 0 (LICENSE MIT добавлен, `1111.json` удалён, README дополнен парным фронтом). Опубликован: `github.com/voitev/deep-agent-server`, `master` отслеживает `origin/master`. 34 файла в `src`, 14 тест-файлов; проверено на этапе 0: typecheck чистый, 189 тестов зелёные |

Ключевые точки интеграции, уже существующие в коде:

- Контракт вложений общий: фронт кладёт в сообщение блок `[[CHAT_ATTACHMENTS]]...[[/CHAT_ATTACHMENTS]]` с `fetchUrl`; backend парсит его (`src/tools/chat-attachments.ts`) и скачивает файл тулами `fetch_image/fetch_audio/fetch_pdf/fetch_text`.
- Во фронте граница хранилища выделена: интерфейс `FileStorage {save/read/delete}` (`src/lib/uploads/types.ts:49`), единственное место выбора провайдера — `getFileStorage()` (`src/lib/uploads/server/index.ts:14`), сейчас всегда `LocalFileStorage` (`.data/uploads/<uuid>.bin` + `<uuid>.json`).
- Валидация загрузки фронта: `src/lib/uploads/server/validation.ts` (magic bytes по каждому kind, лимиты из `config.ts` по env), определение kind централизовано в `src/lib/uploads/mime.ts`.
- Backend не ходит в хранилище напрямую: он скачивает файл по `fetchUrl` через allowlist ориджинов `FETCH_FILE_ALLOWED_ORIGINS` (`src/lib/attachment-download.ts`), поэтому для живого деплоя достаточно, чтобы origin фронта был в allowlist, а само хранилище живёт за маршрутами фронта `/api/uploads` и `/api/files/[id]`.

## 3. Целевая топология репозиториев

```text
C:\work\!git_deep-agents-ui-public (клон github.com/voitev/deep-agents-ui @ main a992dc5, без dependabot.yml)
        │  seed: git subtree add --prefix=apps/web (только первичный импорт, этап 1)
        ▼
voitev/ai-file-agent-starter (ЕДИНСТВЕННЫЙ канонический репозиторий разработки демо)
        ├── apps/web    (subtree из публичного клона @ main)
        ├── apps/agent  (subtree из deep-agent-server @ master)
        ├── docs/       (архитектура, деплой, демо-сценарии, upstream-sync)
        └── корневые скрипты (dev:web / dev:agent / verify — делегирование)
        │  релизный экспорт: subtree split → push в рабочую копию публичного клона
        ▼
github.com/voitev/deep-agents-ui · github.com/voitev/deep-agent-server (публичные витрины)

deep-agent-server (локальный) ── seed для apps/agent после подготовки этапа 0, дальше витрина
langchain-ai/deep-agents-ui (upstream) ── внешняя референс-линия, только ручной аудит diff'ов
voit_apps/deep-agents-ui (локальная dev-копия) ── ВНЕ СХЕМЫ, retired; папку не трогаем решением владельца
```

Правила:

- Дальнейшая разработка демо (Blob, авторизация, типы файлов) ведётся **только в стартере** — это единственный источник истины. Публичные репозитории — seed (для фронта один раз) и релизные экспорты.
- После создания стартера в публичный клон фронта ручные коммиты не делаются: туда пишутся только `subtree split`-экспорты из стартера (этап 8), перед push — fetch и проверка fast-forward. Иначе публичная витрина разойдётся со стартером и станет вторым источником истины. Единственное исключение — уже выполненный до создания стартера cleanup-коммит `a992dc5` (удаление `.github/dependabot.yml`).
- Dependabot живёт только в корне стартера. На GitHub-витрине version updates отключены до seed удалением `.github/dependabot.yml`: кнопки Disable для version updates в UI нет (в Settings → Advanced Security есть тумблеры только для alerts и security updates — их не трогаем). Существующие dependabot-ветки на витрине удалены, новые не должны появляться; если появились — удалять ветки на GitHub, в `main` не мержить.
- Upstream никогда никуда не мёрджится: у `apps/web` нет merge-ancestry с `langchain-ai/deep-agents-ui`, и это принятое решение, а не недостаток. Синхронизация с upstream — ручной аудит diff'ов на отдельной ветке стартера (этап 6, `docs/upstream-sync.md`).
- Локальная dev-копия фронта не используется, не чинится и не коммитится; решением владельца папка заморожена полностью — не трогать вообще до отдельного будущего решения, в разработке не участвует. Её незакоммиченные изменения в стартер не переносятся (они уже есть в публичном `main` коммитом `b3ff596`); единственная уникальная строка `.gitignore` на этапе 1 признана ненужной и не переносилась (зафиксировано в `docs/upstream-sync.md` стартера).
- Пакетные менеджеры внутри приложений на первом этапе не унифицируем: web остаётся на pnpm (свой `pnpm-lock.yaml`), agent — на npm (свой `package-lock.json`), корневые скрипты делегируют. Деплой каждого приложения автономен: Vercel собирает `apps/web`, LangSmith деплоит `apps/agent`.
- Лицензия всех своих добавлений — MIT (совместимо с апстримом).

## 4. Поэтапный план работ

### Этап 0. Подготовка backend и публичного клона

**Статус: выполнено.** Backend опубликован (`github.com/voitev/deep-agent-server`): `d6ccb37` — LICENSE MIT добавлен, `1111.json` удалён, README дополнен парным фронтом; `6d8f5cf` — план приведён к seed-топологии и Dependabot-решению. Публичный клон фронта подготовлен владельцем: `a992dc5` (удалён `dependabot.yml`), dependabot-ветки удалены, дерево чистое. Проверки этапа 0: typecheck чистый, 189 тестов зелёные, `git log --all -- .env` пуст.

1. В `deep-agent-server`: добавить `LICENSE` (MIT), проверить `.gitignore` (`.env` не коммитится — в репо есть локальный `.env`, не должен попасть в git) и назначение трекаемого `1111.json` (мусор — удалить), при необходимости поправить README (указать парный фронт и формат `[[CHAT_ATTACHMENTS]]`).
2. Создать публичный GitHub `voitev/deep-agent-server`, запушить `master`.
3. Подготовить публичный клон фронта (выполнено владельцем как внешние действия): все dependabot-ветки удалены на GitHub (сначала две stale от корня `3600413`, затем пять npm-веток от линии `main`), `.github/dependabot.yml` удалён коммитом `a992dc5` и запушен — это единственный ручной коммит в витрину до создания стартера; fetch сделан, дерево чистое, `main` на `a992dc5`, `git branch -r` — только `origin/main`. При повторном выполнении шага: кнопки Disable для version updates в UI GitHub не искать (не существует) — отключать удалением файла, ветки не мержить.
4. Зафиксировать имя/путь стартера: `C:\work\voitev\ai-file-agent-starter`.

**Критерий готовности:** оба seed доступны и чисты (публичный `main` = `a992dc5` без `dependabot.yml` и без dependabot-веток, backend `master` = `d6ccb37` запушена); секретов в git нет (`git log --all -- .env` пуст); `1111.json` удалён; для backend прогнаны typecheck и тесты (зелёные).

### Этап 1. Скелет монорепо стартера

**Статус: выполнено, стартер запушен владельцем** (`github.com/voitev/ai-file-agent-starter`, `main` = `e641d1d`: subtree-импорты `fcccd8b` apps/web @ `a992dc5` и `6f03d0c` apps/agent @ `6d8f5cf`, поверх — скелетный коммит чистки и корня). Проверки этапа 1: зависимости встали из lockfile (`npm ci`, `pnpm install --frozen-lockfile`); агент — typecheck чистый и 189 тестов зелёные; фронт — `pnpm verify` полностью зелёный включая build; runtime-smoke — агент `/ok` 200, web `/` 200, текстовый прогон через LangGraph API ответил `starter-ok`. Локально в стартере лежат только игнорируемые файлы для запуска (`.env` агента, `.env.local` фронта, `node_modules`) — в git их нет.

1. `git init` в `C:\work\voitev\ai-file-agent-starter`; создать публичный GitHub-репозиторий того же имени.
2. Импорт фронта с сохранением истории публичного клона:
   `git subtree add --prefix=apps/web "C:\work\!git_deep-agents-ui-public" main`
3. Импорт агента: `git subtree add --prefix=apps/agent <deep-agent-server> master`
4. Чистка копии фронта в стартере:
   - удалить `apps/web/examples/demo-agent` (его заменяет наш агент), убрать скрипты `demo:dev`/`demo:typecheck` из `apps/web/package.json` и ссылку на них из `typecheck`;
   - трекаемых `apps/web/plans` и `.opencode` в публичном seed нет — если появятся локально, не коммитить;
   - проверить единственную уникальную правку retired-копии — строку `/PUBLISHING.release-starter.md` в `.gitignore`: нужна — перенести в `apps/web/.gitignore` стартера, не нужна — оставить;
   - расхождение с seed (чистка demo-agent) задокументировать в `docs/upstream-sync.md`.
5. Корневой `package.json` (private, без workspace на первом этапе) со скриптами:
   - `dev:web` → `pnpm --dir apps/web dev`
   - `dev:agent` → `npm --prefix apps/agent run dev`
   - `verify` → `pnpm --dir apps/web verify` + `npm --prefix apps/agent run typecheck` + `npm --prefix apps/agent test`
   - корневой `.github/dependabot.yml` в стартере: две записи `package-ecosystem: npm` для `/apps/web` и `/apps/agent`, расписание weekly. Внутри `apps/web/.github/dependabot.yml` не создавать — файл удалён из seed ещё на этапе 0 (`a992dc5`), Dependabot на витрине не должен оживать при экспортах
6. Корневой README-заготовка: назначение, схема, быстрый локальный старт (поднять agent на :2024, web на :3000, Settings: Deployment URL `http://127.0.0.1:2024`, Assistant ID `agent`).
7. Локальную dev-копию зафиксировать как retired **без касания папки**: решением владельца `voit_apps/deep-agents-ui` вообще не трогается и не участвует в разработке. Архивация/удаление — только отдельным будущим решением владельца, не блокер следующих этапов.

**Критерий готовности:** свежий клон стартера по README поднимает оба процесса; в чате проходит текстовый диалог без файлов; дерево `apps/web` соответствует публичному `main`, кроме коммита чистки шага 4.

### Этап 1.5. Перенос плана в корень стартера; Next.js/design скиллы, MCP, AGENTS.md, DESIGN.md (инструменты разработки)

**Статус: выполнено.** Шаг 0: канонический план перенесён из backend-репо в `plans/` корня стартера, в backend оставлен stub, устаревшая копия `apps/agent/plans/ai-file-agent-starter-plan.md` удалена (расхождение с seed зафиксировано в `docs/upstream-sync.md`). Шаг 1.5: в корне стартера — `.agents/skills/` + `skills-lock.json` (next-dev-loop, next-bundle-optimizer, next-performance, vercel-react-best-practices, web-design-guidelines; установка Copy-режимом из `vercel/next.js` и `vercel-labs/agent-skills`), `opencode.jsonc` с MCP `next-devtools`, корневой `AGENTS.md`; в `apps/web` — только `DESIGN.md` (фиксация существующих shadcn/slate-токенов, без редизайна) и чистка stale-описания `demo-agent` в `AGENTS.md`. Impeccable-хук и скилл `agent-browser` (дубль глобального MCP `browse`) не устанавливались. Проверки: `/skills` и `/mcps` из корня стартера, dev-сервер web отвечает, `pnpm verify` и агентные typecheck/тесты зелёные, subtree split не уносит корневые файлы.

1. **Шаг 0 — перенос плана.** Актуальная версия из backend-репо копируется в `plans/` корня стартера (после завершения плана файл заархивирован в `plans/archive/ai-file-agent-starter-plan.md`); внутри правятся отсылки «план живёт в backend-репо» (§9, шаблон сессии) и фиксируется этап 1.5. Устаревшая копия в `apps/agent/plans/` удаляется, расхождение записывается в `docs/upstream-sync.md`. В backend-репо вместо плана остаётся stub-переадресация (коммит и push — владелец).
2. **Скиллы из корня стартера** (режим Copy, не symlink):
   `npx skills add vercel/next.js -a opencode` и
   `npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices web-design-guidelines -a opencode`.
   После установки проверить `git status`: новое только в корневых `.agents/skills/` и `skills-lock.json`, lockfile'ы и `package.json` приложений не изменены; состав установленного пакета аудирован (лишнее удалить), источник и дату зафиксировать в `docs/upstream-sync.md` (обновление скиллов = повторный add + ревью diff + verify).
3. **`apps/web/DESIGN.md`** — только фиксация существующих токенов (палитра `components.json`, `tailwind.config.mjs`, `src/app/globals.css`); существующий upstream-UI не рестайлится, новые поверхности (превью типов — этапы 2–3, логин — этап 5) проектируются по этим токенам. Impeccable-хук не включать без отдельного решения.
4. **MCP next-devtools** в корневом `opencode.jsonc`: `npx -y next-devtools-mcp@<запиненная версия>` (не `@latest`). Работает при поднятом `dev:web` (эндпоинт Next 16 `/_next/mcp`); смена порта dev-сервера — в troubleshooting корневого `AGENTS.md`.
5. **Корневой `AGENTS.md`** стартера: монорепо и корневые скрипты, запуск OpenCode из корня стартера, ссылка на этот план, правила subtree/экспорта, заморозка `voit_apps/deep-agents-ui`, когда применять каждый скилл (`next-dev-loop` — после UI-правок с проверкой на живом dev-сервере; `web-design-guidelines` — обязательный чек перед UI-правками этапов 2, 3, 5 против `apps/web/DESIGN.md`; визуальная проверка — MCP `browse`). Одновременно почистить stale `examples/demo-agent`/`demo:*` в `apps/web/AGENTS.md`.

**Критерий готовности:** из корня стартера `/skills` показывает установленные скиллы, `/mcps` — connected `next-devtools` при поднятом `dev:web`; dev-сервер web отвечает и ошибки компиляции видны через MCP; `git status` содержит только файлы выше; `verify` обоих приложений зелёный; сухой `subtree split --prefix=apps/web` не содержит корневых `.agents/`, `skills-lock.json` и `opencode.jsonc`.

### Этап 2. Расширение типов файлов, фаза A (фронт + backend, до адаптеров хранилища)

**Статус: выполнено (2026-12-15).** Пре-чек аудио: модель `qwen/qwen3-asr-1.7b` из локального env приняла реальные WAV и MP3 (HTTP 200, транскрипты совпали с исходной фразой) — MP3/WAV остались в этапе. Контракт MIME расширен синхронно в `apps/web` (`types.ts`, `constants.ts`, `mime.ts`) и `apps/agent` (`chat-attachments.ts`). Детект фронта: GIF (`GIF87a/GIF89a`), AVIF (`ftyp` + brand `avif/avis`, проверяется до audio/mp4), MP3 (`ID3` или MPEG frame sync с проверкой version/layer/bitrate), WAV (`RIFF`+`WAVE`), текст по расширениям `.txt/.md/.csv/.json`; добавлены браузерные алиасы (`audio/x-wav`, `text/x-markdown`, `text/x-csv`, `application/x-json`) и fallback по расширению для пустого/`octet-stream` MIME. Kind в `validation.ts` теперь берётся из `getAttachmentKindFromMime` вместо литерального тернара. Backend: `ports.ts` (`AudioFormat` += `mp3|wav`), `audio-format.ts`, `fetch_audio.tool.ts` (Accept + success-схема), `fetch_text.tool.ts` (text-like MIME, success-схема, описание), промпт `agent.ts`; `fetch_image.tool.ts` правок не потребовал. UI: `accept` в `ChatInterface.tsx`, fallback kind в `AttachmentPreview.tsx`. Тесты: во фронте добавлен `vitest` (devDependency, только `src/lib/uploads/**`, подключён в `verify`) — 40 тестов; у агента 204 теста (было 189), включая GIF/AVIF через sharp и отказ на чужие magic bytes. Проверки: `npm run verify` из корня полностью зелёный; API-прогон 7 типов (GIF, AVIF, MP3, WAV, MD, CSV, JSON) — загрузка `201`, нужный тул вызван, ответы по содержимому верны (7/7); бинарник, переименованный в `.md`/`.txt`, отклонён с `415 UNSUPPORTED_FILE_TYPE` (переименованный GIF под `.md` корректно принимается как `image/gif` — тип определяется по байтам). Документация: `apps/web/docs/file-handling.md`, `backend-contract.md`, `configuration.md`, `apps/agent/README.md`, `docs/upstream-sync.md`. Локально добавлен `FETCH_FILE_ALLOWED_ORIGINS=http://127.0.0.1:3000` в `apps/agent/.env` (файл в gitignore; без него тулы не читают файлы). Остаточный риск: UI-путь (клик по пикеру) визуально не проверялся — по решению владельца приёмка только API.

Расширяем существующие kind, новые тулы не нужны. **MD в этом этапе обязателен** (явный сценарий приёмки ниже). Порядок: сначала публичный контракт (списки MIME) синхронно в обоих приложениях стартера, потом валидация/детект, потом тесты.

**2.1 Фронт (`apps/web`), файлы:**

| Файл | Изменение |
|---|---|
| `src/lib/uploads/types.ts` | Новые MIME в union: `image/gif`, `image/avif`, `audio/mpeg`, `audio/wav`, `text/markdown`, `text/csv`, `application/json` (kind для текстовой тройки остаётся `text`) |
| `src/lib/uploads/constants.ts` | Списки по kind; лимиты переиспользуют существующие env (`MAX_IMAGE/AUDIO/TEXT_UPLOAD_BYTES`); текст hints обобщить с «plain text» на «text-like file» |
| `src/lib/uploads/mime.ts` | `getAttachmentKindFromMime`: добавить маппинги новых MIME на существующие kind |
| `src/lib/uploads/server/validation.ts` | Magic bytes: GIF (`GIF87a/GIF89a`), AVIF (`ftyp` + brand `avif/avis`), MP3 (`ID3` или MPEG frame sync), WAV (`RIFF`+`WAVE`); текстовую детекцию обобщить: расширение ∈ {`.txt,.md,.csv,.json`} + строгий UTF-8 + без NUL → MIME по расширению; обновить `MIME_EXTENSIONS` и текст `UNSUPPORTED_FILE_MESSAGE` |
| `src/lib/uploads/client.ts` | Для текстовой тройки браузерный `file.type` часто пуст/`""` — добавить fallback определения kind по расширению файла, когда MIME пустой или `application/octet-stream` |
| `docs/file-handling.md` | Таблица типов и лимитов |

**2.2 Backend (`apps/agent`), файлы:**

| Файл | Изменение |
|---|---|
| `src/tools/chat-attachments.ts` | `SUPPORTED_MIME_TYPES` += новые MIME; kind-enum не меняется |
| `src/tools/ports.ts` | `AudioFormat` += `"mp3" \| "wav"` |
| `src/tools/audio-format.ts` | `AUDIO_FORMATS` += `audio/mpeg→mp3`, `audio/wav→wav`; детект mp3/wav по magic в `detectAudioFormat` |
| `src/tools/fetch_audio.tool.ts` | Accept-заголовок дополнить `audio/mpeg,audio/wav` |
| `src/tools/fetch_text.tool.ts` | `validateContentType`: разрешить `text/plain`, `text/markdown`, `text/csv`, `application/json` (строгий UTF-8 и обрезка — как сейчас) |
| `src/tools/fetch_image.tool.ts` | Только Accept-заголовок (`image/gif,image/avif`); детектор sharp-пути gif/avif уже умеет |
| `src/agent.ts` | Системный промпт: новые MIME не требуют правок (тулы те же), проверить формулировки про аудио/текст |

**2.3 Тесты:**

- Backend (vitest уже есть): обновить/дополнить `chat-attachments.test.ts`, `audio-format.test.ts`, `fetch_audio.test.ts`, `fetch_text.test.ts`, `fetch_image.test.ts` — новые MIME принимаются, чужие magic bytes отклоняются, бинарный «текст» отклоняется.
- Фронт: добавить vitest как devDependency только для `src/lib/uploads/**` (validation/mime/constants) — юнит-тесты на детект каждого нового типа и отказ по magic bytes. Подключить в `verify`.

**Критерий готовности:** локально загружаются и читаются агентом: GIF и AVIF (vision-описание), MP3 и WAV (транскрипт), `.md/.json/.csv` (ответы по содержимому); файлы с подменой типа отклоняются на `/api/uploads`. **Выполнено 2026-12-15: 7/7 типов прошли сквозной прогон, негативный сценарий — `415 UNSUPPORTED_FILE_TYPE`.**

**Предварительная проверка (до кода):** подтвердить, что выбранная в env модель транскрипции OpenRouter принимает mp3/wav; если нет — WAV/MP3 остаются в roadmap, а не в этапе.

### Этап 3 (ОБЯЗАТЕЛЬНЫЙ, выполняется до живого деплоя). DOCX — новый kind `document`

**Статус: выполнено (2026-12-15).** Фронт: kind `document` (MIME `application/vnd.openxmlformats-officedocument.wordprocessingml.document`), детект `PK\x03\x04` **+ запись `word/document.xml`** — голый PK не используется, переименованные XLSX/PPTX/plain ZIP отклоняются; `MAX_DOCUMENT_UPLOAD_BYTES` (дефолт 25 MB, как PDF), hint на `fetch_docx`, превью в `AttachmentPreview` и карточка `MessageDocumentCard`. Backend: kind в `chat-attachments.ts`, порт `DocxExtractor` в `ports.ts`, сервис `src/services/docx-extraction.ts` на `mammoth` 1.13.1 (новая зависимость `apps/agent`; injectable loader для тестов, timeout, маппинг ошибок в `CORRUPTED`/`EXTRACTION_FAILED`/`TIMEOUT`), `fetch_docx.tool.ts` + composition root `fetch_docx.ts` по образцу `fetch_pdf*`, строки в промпте `agent.ts`. Контракт результата — по образцу `fetch_text`: `text` + `chars`/`totalChars`/`truncated` (кап `DOCX_MAX_CHARS`, дефолт 50 000), без `pageRange`; таблицы mammoth сплющивает в текст ячеек в порядке чтения — ограничение зафиксировано в `fetch_docx.tool.ts`, README агента и backend-contract. Тесты: фронт 47 (было 40), агент 226 (было 204), включая отказ generic ZIP под `.docx` на обоих уровнях; `npm run verify` из корня полностью зелёный. Сквозной прогон: реальный `.docx` (заголовок, абзац, таблица) загрузился (`201`, kind `document`), агент вызвал `fetch_docx` и ответил по содержимому (токены из абзаца и ячейки таблицы); поддельный ZIP под `.docx` — `415 UNSUPPORTED_FILE_TYPE`. UI-путь проверен в браузере на живом dev-сервере: превью вложения, карточка документа в сообщении пользователя, вызов `fetch_docx` и ответ агента. Документация: `apps/web/docs/file-handling.md`, `backend-contract.md`, `configuration.md`, `.env.example` обеих сторон, `apps/agent/README.md`, `docs/upstream-sync.md`; заодно почищены stale-утверждения про отсутствие тестов в `apps/web/AGENTS.md`.

1. Фронт: новый kind `document` (MIME `application/vnd.openxmlformats-officedocument.wordprocessingml.document`), magic `PK\x03\x04`, env `MAX_DOCUMENT_UPLOAD_BYTES`, hint, иконка/превью.
2. Backend: kind в enum `chat-attachments.ts`, новый порт `DocxExtractor` в `ports.ts`, сервис `src/services/docx-extraction.ts` (библиотека `mammoth` — zip+XML→текст; обоснование зависимости: ручной разбор OOXML дороже и хрупче), `fetch_docx.tool.ts` + composition root по образцу `fetch_pdf*`, строка в промпте `agent.ts`, тесты.
3. Документация обеих сторон.

**Критерий готовности: выполнено 2026-12-15** — реальный `.docx` загружается и читается `fetch_docx` (ответы по заголовкам/таблицам), переименованный ZIP/XLSX отклоняется, `verify` обоих приложений зелёный.

### Этап 4. Адаптер хранилища Vercel Blob (фронт)

**Статус: выполнено (2026-12-15), включая приёмку на реальном Blob-сторе.** `@vercel/blob` **2.9.0** запинена exact в `apps/web`; API проверен по установленным типам пакета (`dist/index.d.ts`): `put(pathname, body, {access: 'private', contentType, token})` (тело — `Buffer.from(data)`, т.к. `Uint8Array` в типе `PutBody` не значится), `get(..., {access: 'private'})` → `{statusCode, stream} | null`, `head` бросает `BlobNotFoundError`, `del` принимает pathname. Новый `src/lib/uploads/server/vercel-blob-storage.ts` зеркалит локальную раскладку: `attachments/<uuid>.bin` + sidecar `attachments/<uuid>.json`, pathname только из UUID (`isValidFileId`-гард, `INVALID_FILE_ID`); missing → `null`, corrupt sidecar → `STORAGE_ERROR`, при ошибке второго `put` — cleanup первого объекта через `del`. `getFileStorage()` выбирает по `STORAGE_DRIVER` (`local` по умолчанию | `vercel-blob`); `vercel-blob` без `BLOB_READ_WRITE_TOKEN` — явная ошибка при первом вызове, без fallback на local (покрыто тестом). По решению владельца `ownerEmail?: string` добавлен сразу и в `StoredFile`, и во вход `save()`; локальный адаптер пишет его в sidecar, `parseStoredFile` экспортирован из `local-storage.ts` и переиспользуется обоими адаптерами (иначе поле терялось бы при чтении). `.env.example` фронта: `STORAGE_DRIVER`, `BLOB_READ_WRITE_TOKEN` (server-side only). Тесты: новый `vercel-blob-storage.test.ts` (мок `@vercel/blob`) — roundtrip save/read/delete с ownerEmail, pathname только из UUID (имя файла пользователя не попадает), missing → `null`, invalid id без обращений к Blob, delete missing → `false`, corrupt sidecar, cleanup при ошибке sidecar-put, фабрика (default/vercel-blob/без токена/неизвестный драйвер) и ownerEmail локального адаптера; фронт 61 тест (было 47), агент 226 без изменений. Проверки: baseline `npm run verify` до правок зелёный; после — `npm run verify` из корня полностью зелёный (web format/lint/typecheck/61 тест/build, агент typecheck+226). Runtime-smoke на живом dev-сервере (локальный драйвер): `POST /api/uploads` → 201, `GET /api/files/<uuid>` → 200 (12 байт), Range `bytes=0-3` → 206 `Content-Range: bytes 0-3/12`; `/_next/mcp` `get_compilation_issues` пуст, страница рендерится в браузере (UI этап не менял). Приёмка на реальном Blob-сторе (2026-12-15, владелец создал Blob-стор и задал `STORAGE_DRIVER=vercel-blob` и `BLOB_READ_WRITE_TOKEN` в локальном `apps/web/.env.local`, значения не коммитятся): загрузка через UI создала в приватном сторе `attachments/<uuid>.bin` и `attachments/<uuid>.json`, локального файла в `.data/uploads` нет; неавторизованный `fetch` по URL blob → `403`; `GET /api/files/<uuid>` → `200` (SHA-256 совпал), Range `bytes=0-7` → `206` `Content-Range: bytes 0-7/68`; прогон графа через LangGraph API (`agent`, вложение в `[[CHAT_ATTACHMENTS]]`): модель вызвала `fetch_image` по `http://127.0.0.1:3000/api/files/<uuid>`, тул прочитал файл через `/api/files` и ответил по содержимому изображения. Тестовые объекты обоих прогонов после проверки удалены из стора (проверено `list` → 0, `GET` → `404` после распространения удаления). Документация: `apps/web/docs/file-handling.md`, `configuration.md`, `roadmap.md`, `architecture.md`, `docs/upstream-sync.md`.

1. Добавить зависимость `@vercel/blob` в `apps/web` (версию запинить; **проверить API по установленным типам пакета** — `put/get/head/del`, доступ `private`; не копировать слепо пример из vercel/chatbot, там старая версия и публичный доступ).
2. Новый файл `src/lib/uploads/server/vercel-blob-storage.ts`, реализующий `FileStorage`:
   - `save`: `put` бинарника по pathname `attachments/<uuid>.bin` с `access: 'private'` и `contentType`; метаданные — sidecar `attachments/<uuid>.json` (зеркалит локальную раскладку `<uuid>.bin`+`<uuid>.json`, БД не нужна);
   - `read`: чтение sidecar + бинарника, вернуть `{metadata, data}` как `LocalFileStorage`; нет объекта → `null`;
   - `delete`: `del` обоих объектов.
3. `src/lib/uploads/server/index.ts`: `getFileStorage()` выбирает по `process.env.STORAGE_DRIVER` (`local` по умолчанию | `vercel-blob`); при `vercel-blob` без токена — понятная ошибка при первом вызове, не молчаливый fallback.
4. Расширить `StoredFile` необязательным полем `ownerEmail?: string` (нужно этапу 5; локальный адаптер пишет его в sidecar тем же полем).
5. `apps/web/.env.example`: `STORAGE_DRIVER`, `BLOB_READ_WRITE_TOKEN` (server-side only, не `NEXT_PUBLIC_*`).
6. Тесты адаптера (vitest, мок `@vercel/blob`): roundtrip save/read/delete, отсутствующий id → `null`, pathname строится только из UUID, имя файла пользователя в путь не попадает.

**Критерий готовности: выполнено 2026-12-15** — при `STORAGE_DRIVER=vercel-blob` загрузка через UI создаёт объекты в реальном Blob-сторе, `GET /api/files/<uuid>` отдаёт файл (включая Range `206`), агентный `fetch_image` читает файл как раньше; при `local` поведение проверено smoke-прогоном ранее и не изменилось.

### Этап 5. Авторизация allowlist + сервисный токен агента

**5.1 Фронт:**

1. Зависимости: `bcryptjs` (чистый JS, безопасен в serverless) для сравнения пароля и `jose` для подписанной сессии. Версии проверить при установке.
2. `src/lib/auth/server.ts` (новый): чтение env `ALLOWED_EMAILS` (список через запятую) и `DEMO_PASSWORD_HASH` (bcrypt-хэш общего демо-пароля); проверка только если email в allowlist; сессия — JWT `{email, exp}` (7 дней) в httpOnly cookie `demo_session` (`Secure` в production, `SameSite=Lax`).
3. `src/app/login/page.tsx` — минимальная форма (email + пароль); `src/app/api/auth/login/route.ts` (POST, проверка, установка куки; простая in-memory попытка-лимит по email — best-effort для демо, задокументировать ограничение serverless) и `logout` (очистка куки + кнопка выхода в существующем хедере чата с минимальными правками).
4. Защита маршрутов: `src/middleware.ts` — **внимание, Next 16**: проверить конвенцию установленного Next (в Next 16 middleware переименован в `proxy.ts`, как в vercel/chatbot) и использовать принятую в этой версии. Matcher: всё, кроме `/login`, `/api/auth/*`, статики. Правила:
   - есть валидная сессия → пропустить;
   - путь `/api/files/*` и заголовок `x-agent-service-token` равен `AGENT_FILE_SERVICE_TOKEN` (сравнение через timing-safe equality; env задан только на сервере) → пропустить (это канал агента);
   - иначе страницы → редирект на `/login`, API → `401`.
5. Ownership: роут `POST /api/uploads` пишет `ownerEmail` из сессии в `save()`; роут `GET /api/files/[id]` после `storage.read(id)` и до отдачи байтов проверяет: сессия совпадает с `metadata.ownerEmail` **или** есть service-token; иначе `404` (не `403`, чтобы не подтверждать существование файла). Заодно добавить заголовок `Content-Security-Policy: sandbox` на отдачу файлов (PDF — активный формат).
6. Документация: `docs/file-handling.md` раздел Security переписать под новую модель; `.env.example` дополнить `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH`, `AGENT_FILE_SERVICE_TOKEN`, `AUTH_SECRET` (ключ подписи JWT).

**5.2 Backend:**

1. `src/lib/attachment-download.ts`: если задан env `AGENT_FILE_SERVICE_TOKEN`, добавлять заголовок `x-agent-service-token` к загрузке вложения (агент ходит только в allowlisted origin, поэтому заголовок не утекает наружу). Без env поведение прежнее.
2. `src/lib/attachment-download.test.ts`: тест — заголовок присутствует при заданном env и отсутствует без него (мок fetch).
3. `.env.example` агента: описать `AGENT_FILE_SERVICE_TOKEN` как обязательный в live-профиле.

**Критерий готовности: выполнено 2026-12-15** — без сессии `/` → `307` на `/login`, `POST /api/uploads` → `401`, `GET /api/files/<uuid>` → `401`; логин каждым allowlisted email выдаёт httpOnly-сессию, неверный пароль → `401`, 6-я попытка за 15 минут → `429`, logout очищает куку; владелец читает свой файл (`200`, Range `206`, `Content-Security-Policy: sandbox`), второй allowlisted пользователь получает `404`; агентный `fetch_image` с `AGENT_FILE_SERVICE_TOKEN` читает файл и отвечает по содержимому, без токена/с неверным токеном — `401`/ошибка загрузки вложения. `npm run verify` зелёный (web 96 тестов, agent 228). Ограничение: лимит логина in-memory (best-effort на serverless), fail-closed без env.

### Этап 6. Упаковка стартера и демо-материалы

1. Корневой README стартера: назначение; архитектура (текстовая схема потоков: браузер → web (auth, uploads, Blob) → LangGraph deployment → тулы → обратно через `/api/files`); локальный quickstart; раздел деплоя (этап 7); таблица «стоимость демо: 0 ₽/мес в пределах бесплатных лимитов» с оговорками; известные ограничения демо-профиля.
2. `docs/demo-scenarios.md` — 6 сценариев для тестеров с точными шагами и ожидаемыми ответами:
   1. фото (jpg/png/gif) → `fetch_image`: описание и текст на изображении;
   2. большой PDF → `fetch_pdf`: агент спрашивает диапазон страниц, пользователь отвечает «1-5», агент читает только их;
   3. DOCX (**обязательно**) → `fetch_docx`: извлечённый текст документа, ответы по заголовкам/таблицам;
   4. голосовое/MP3 → `fetch_audio`: транскрипт;
   5. `.md` (**обязательно**) / `.csv` / `.json` → `fetch_text`: вопросы по содержимому, включая честное сообщение об обрезке длинного текста;
   6. негативный сценарий: переименованный бинарник под `.txt` отклоняется при загрузке.
3. `docs/upstream-sync.md`: описывает принятый ручной процесс — upstream (`langchain-ai/deep-agents-ui`) является внешней референс-линией без merge-ancestry; обновление = аудит diff'ов нового релиза upstream → отдельная ветка в стартере → копирование/перенос нужных файлов в `apps/web` → `pnpm verify` → merge ветки → релизный экспорт в публичные витрины. Плюс фиксация расхождений `apps/web` с seed (чистка demo-agent, этапы 2–5).
4. `docs/roadmap.md` в стартере — матрица расширений (см. раздел 6).
5. Сгенерировать маленькие тестовые фикстуры сценариев инструкцией в доке (бинарные файлы в репозиторий не коммитить).

**Статус: выполнено (2026-12-15).** Корневой `README.md` переписан под текущее состояние: текстовая схема потоков (браузер → web с auth/uploads/Blob → LangGraph deployment → инструменты → `/api/files`), таблицы env обеих сторон, quickstart (генерация `DEMO_PASSWORD_HASH`/`AUTH_SECRET` без plaintext), таблица вложений (форматы, лимиты, тулы), стоимость демо в бесплатных лимитах с оговорками, известные ограничения, указатель на этап 7 и топологию. `docs/demo-scenarios.md` — 6 сценариев с точными шагами, промптами и ожидаемыми ответами по маркерам; `docs/roadmap.md` — матрица расширений из §6; `docs/upstream-sync.md` дополнен расхождениями этапа 6 и исправленной формулировкой про замороженную dev-копию. `scripts/make-demo-fixtures.mjs` генерирует фикстуры без сети и новых зависимостей (PNG через sharp из `apps/agent`, PDF вручную с 6 MB padding, DOCX как настоящий ZIP, WAV через системный TTS, текст и негативный BMP), вывод — git-ignored `demo-fixtures/`; корневой `.gitignore` добавлен. Stale-доки `apps/web` (`README`, `docs/getting-started`, `docs/architecture`, `docs/backend-contract`, `docs/hitl`, `docs/roadmap`, `CONTRIBUTING`, `SECURITY`) переписаны: нет `examples/demo-agent`, `pnpm demo:*`, «text-only», «нет тестов/аутентификации»; описан реальный `apps/agent` с пятью `fetch_*` тулами и без HITL. Приёмка: живой API-прогон всех 6 сценариев (image `HERON-58`/`1,284.50 EUR`; PDF 6.0 MB → `page_selection_required` → страницы 1-3; DOCX `ZEBRA-731`/`418,000`; WAV-транскрипт; MD/CSV/JSON; `long-notes.md` — честная обрезка 20 000 из 28 568 символов; `fake-notes.txt` → `415 UNSUPPORTED_FILE_TYPE`), проверки доступа (`401` без сессии, `200` владельцу и сервисному токену, `404` второму пользователю), UI-путь в браузере. По ходу приёмки найдены и исправлены два блокера quickstart: `allowedDevOrigins: ["127.0.0.1"]` в `apps/web/next.config.ts` (Next 16 блокировал dev-ресурсы) и `http://127.0.0.1:3000` в CORS `apps/agent/langgraph.json`; оба документированы в README и troubleshooting.

**Критерий готовности: выполнено 2026-12-15** — человек со стороны проходит quickstart по README (оба процесса, логин, Settings) и все 6 сценариев из `docs/demo-scenarios.md`; ожидаемые ответы сверены с реальным прогоном по маркерам. `npm run verify` зелёный (web 96 тестов, agent 228), относительные ссылки в изменённых доках проверены.

### Этап 7. Живой деплой (ОТЛОЖЕН / ОПЦИОНАЛЬНО)

**Статус: отложен/опционален (решение владельца, 2026-12-16).** Публичный стенд не разворачивается: демо показывается в локальном профиле (quickstart корневого README + `docs/demo-scenarios.md`), публичной ссылки нет. Актуальные условия на 2026-12-16: Agent Server на LangSmith Cloud требует план Plus или выше; бесплатный Developer-план деплой не поддерживает; Plus — $39/seat/мес и включает 1 маленький serverless Agent Server, дополнительные ресурсы и трассы — pay-as-you-go. Цены и условия перепроверять перед оплатой. Шаги ниже сохранены как инструкция на случай отдельного решения владельца (Plus или альтернативный хостинг из §6); без этого решения не выполняются.

**7.1 Backend на LangSmith:**

1. Аккаунт LangSmith, API key с доступом к Agent Server; проверить актуальные условия тарифа деплоймента на момент работ (Agent Server на Cloud требует Plus или выше; квоты и цены могут меняться — зафиксировать увиденные цифры в docs).
2. Деплой агента из `apps/agent`: `npx @langchain/langgraph-cli deploy` (beta-команда; при отсутствии Docker — remote build). Перед деплоем проверить по документации CLI для установленной версии, как передаются env и выбирается имя деплоймента.
3. Env деплоймента (UI LangSmith, не git): `OPENROUTER_API_KEY`, `AGENT_MODEL`, `VISION_MODEL`, `AUDIO_TRANSCRIPTION_MODEL`, `FETCH_FILE_ALLOWED_ORIGINS=https://<demo-домен Vercel>`, `AGENT_FILE_SERVICE_TOKEN=<тот же секрет, что на фронте>`, `LANGSMITH_TRACING=false` (экономим квоту трейсов; при желании включить только на dev-воркспейсе).
4. Зафиксировать URL деплоймента и assistant/graph id (`agent`).

**7.2 Фронт на Vercel:**

1. Создать проект из стартера (root directory `apps/web`), создать Blob store (Hobby, лимиты проверить в кабинете и записать в docs).
2. Env проекта: `STORAGE_DRIVER=vercel-blob`, `BLOB_READ_WRITE_TOKEN` (автоматически от стора), `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH`, `AUTH_SECRET`, `AGENT_FILE_SERVICE_TOKEN`, `NEXT_PUBLIC_APP_ORIGIN=https://<домен>`, `NEXT_PUBLIC_LANGGRAPH_API_URL=<URL деплоймента LangSmith>`, `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID=<id из 7.1>`.
3. Live-профиль лимитов: проверить лимит тела запроса serverless-функций Vercel на момент деплоя; при подтверждённом лимите ~4,5 MB выставить в env демо-лимиты `MAX_IMAGE_UPLOAD_BYTES=4194304`, `MAX_AUDIO_UPLOAD_BYTES=4194304`, `MAX_PDF_UPLOAD_BYTES=4194304` (и отразить в README, что direct client upload к Blob — шаг расширения). Если лимит иной — значения по факту.
4. (Рекомендуемое hardening, 0,5 дня) Прокси к LangGraph сервером фронта: проверить, как клиент фронта передаёт LangSmith-ключ (`ClientProvider`/`useChat` с `x-auth-scheme: langsmith`); если ключ уходит в браузер через `NEXT_PUBLIC_*`, добавить роут-прокси `src/app/api/langgraph/[...path]/route.ts` по образцу stockbroker, инжект `LANGSMITH_API_KEY` сервером, а `NEXT_PUBLIC_LANGSMITH_API_KEY` убрать. Если ключ не используется вашим деплойментом — зафиксировать это в docs и шаг пропустить.
5. Деплой и проверка переменных в логах функций (без значений секретов).

**7.3 Сквозная проверка на живом стенде:** аккаунт из allowlist, все 6 сценариев из этапа 6 (включая обязательные DOCX и MD), проверка: объекты в Blob, runs в LangSmith, отсутствие ошибок в логах Vercel; негативные проверки: без логина нельзя открыть чат и загрузить файл, токен агента не светится в клиентском бандле.

**Критерий готовности (если этап когда-либо возобновлён):** внешнему авторизованному пользователю передаётся одна ссылка; он сам проходит сценарии без помощи разработчика. Сейчас не применимо: этап отложен, публичный стенд не заявлен.

### Этап 8. Публичные экспорты и релиз

**Статус: выполнен (2026-12-16).** Публичный стенд для экспорта не требовался: этапы 0–6 приняты в локальном профиле, этап 7 отложен. Перед экспортом прогнан `npm run verify` из корня: web format/lint/typecheck/96 тестов/build и agent typecheck/228 тестов зелёные. Подготовительный коммит стартера `8ffaeba` (README агента со ссылкой на стартер, stub плана в backend-экспорте, чистка `.env.example` и issue-шаблона, запись в `docs/upstream-sync.md`).

- `apps/web` → `b30ca82`: fast-forward локального `main` в `!git_deep-agents-ui-public` от seed `a992dc5`; в экспорте нет `dependabot.yml` и корневых файлов стартера. Опубликовано в `voitev/deep-agents-ui`.
- `apps/agent` → `12dd628`: локальный `master` в клоне `deep-agent-server` переставлен с публичного `3d75627` на линию экспорта (fast-forward невозможен: после seed `6d8f5cf` в публичном репозитории было два docs-only коммита со stub; владелец отдельно согласовал force push). Stub сохранён в `apps/agent/plans/ai-file-agent-starter-plan.md`, README экспорта ведёт на стартер. Корневых файлов стартера в экспорте нет. Опубликовано в `voitev/deep-agent-server`.
- Тег стартера `v0.1.0` опубликован на GitHub. После закрытия релиза план перенесён в `plans/archive/`; ссылка в stub обновлена на архивный путь отдельной docs-синхронизацией.

1. Экспорт `apps/web` из стартера в `voitev/deep-agents-ui`: `subtree split --prefix=apps/web` (история стартера по этой линии восходит к seed `a992dc5` публичного клона; `dependabot.yml` в экспорте отсутствует — Dependabot живёт только в корне стартера) → push в `main` рабочей копии `!git_deep-agents-ui-public`. Перед push обязательны fetch и проверка fast-forward от текущего `main`; force push — только отдельным решением владельца. `apps/agent` в `voitev/deep-agent-server` аналогично.
2. В публичных README обеих витрин — ссылка на стартер и пометка, что разработка ведётся в стартере.
3. Тег стартера `v0.1.0`, скриншоты интерфейса в README по желанию (после проверки, что на скринах нет секретов и персональных данных).

## 5. Порядок этапов и оценка трудоёмкости

| Этап | Содержание | Оценка (1 разработчик) |
|---|---|---|
| 0 | Публикация backend; подготовка публичного клона как seed | 0,5 дня |
| 1 | Скелет монорепо (subtree из публичного клона фронта и backend), локальный текстовый чат | 0,5–1 день |
| 1.5 | Перенос плана в корень стартера; Next.js/design скиллы, MCP next-devtools, корневой AGENTS.md, DESIGN.md | 0,5 дня |
| 2 | Типы файлов фаза A (оба приложения + тесты) | 1–1,5 дня |
| 3 | DOCX новым kind (обязательно, до живого деплоя) | 1–2 дня |
| 4 | Адаптер Vercel Blob + тесты | 1–1,5 дня |
| 5 | Авторизация allowlist + ownership + service-token | 1–1,5 дня |
| 6 | Документация стартера и демо-сценарии | 0,5–1 день |
| 7 | Живой деплой (ОТЛОЖЕН / ОПЦИОНАЛЬНО): LangSmith + Vercel + прокси-харднинг | 1–2 дня (если возобновить) |
| 8 | Экспорты в публичные репозитории, релиз v0.1.0 | 0,5 дня |
| **Итого до локального MVP + экспорт (этапы 0–6 и 8, включая обязательные MD и DOCX; без отложенного этапа 7)** | | **6,5–10 дней** |

## 6. Roadmap расширений (не MVP, фиксируется в docs)

| Направление | Следующие шаги |
|---|---|
| Хранилища | Адаптеры Supabase Storage (плюс его Auth и Postgres), Cloudflare R2 / S3 через S3 SDK — все за тот же `FileStorage`; client-direct-upload в Blob/Supabase для больших файлов; retention/cleanup-джоб по возрасту объектов; хук антивирусной проверки |
| Авторизация | Персональные хэши паролей вместо общего, роли tester/admin, позже Auth.js или Supabase Auth с БД пользователей; квоты на пользователя |
| Типы файлов | XLSX (`fetch_spreadsheet`), PPTX; видео — только превью/кадры, не транскрипция. DOCX и MD не здесь — они обязательны в MVP (этапы 2–3) |
| Хостинг агента | Уход с LangSmith: ин-процесс вызов графа в Next route + чекпоинтер в бесплатный Postgres (Neon) + свой стриминговый транспорт для фронта; трейсинг в self-hosted Langfuse/OpenTelemetry |
| Агент | Доменные под-агенты (DeepAgents), HITL-тул с подтверждением перед чтением больших файлов, structured outputs |
| Качество | E2E-тесты сценариев (Playwright), тесты загрузки в CI обоих приложений |

## 7. Риски и митигации

| Риск | Митигация |
|---|---|
| Тарифы LangSmith: Agent Server на Cloud требует Plus (на 2026-12-16 — $39/seat/мес, 1 маленький serverless включён; бесплатный Developer деплой не поддерживает), условия могут меняться | Публичный стенд не разворачивается (локальный профиль); деплой — только отдельным решением владельца после проверки актуальных цен и квот в кабинете, `LANGSMITH_TRACING=false`; альтернатива — свой хостинг/уход с LangSmith из §6 |
| Лимиты Vercel Blob Hobby (при превышении хранилище останавливается) | Мониторинг в кабинете, cleanup из roadmap, лимиты демо подобраны под сценарии |
| Лимит тела запроса Vercel ломает большие PDF | Live-лимиты env на 4 MB (этап 7.2), direct upload — roadmap |
| Расхождение секретов `AGENT_FILE_SERVICE_TOKEN` фронт/backend | Одна переменная в обоих кабинетах, troubleshooting в docs (401 от `/api/files` = проверить токен) |
| Недоступность модели транскрипции для mp3/wav | Проверка на этапе 2 до написания кода; при отказе тип остаётся в roadmap |
| Ручная синхронизация с upstream (нет merge-ancestry у `apps/web`) | Принятый компромисс решения: редкий аудит diff'ов на ветке стартера, никогда не пытаться merge upstream-истории (`--allow-unrelated-histories` запрещён как инструмент синхронизации) |
| Ручные коммиты в публичный клон разойдутся со стартером | Правило раздела 3: публичный клон — только seed и рабочее место `subtree split`-экспортов; источник истины — стартер; перед push fetch + проверка fast-forward |
| Dependabot на публичной витрине генерирует PR/ветки мимо стартера | Version updates в UI GitHub кнопкой не отключаются — на этапе 0 файл `.github/dependabot.yml` удалён из витрины (`a992dc5`), все dependabot-ветки удалены на GitHub; конфиг живёт только в корне стартера. Если ветки на витрине появятся снова — удалять на GitHub, в `main` не мержить |
| Случайное касание замороженной локальной dev-копии | Решением владельца папка `voit_apps/deep-agents-ui` не трогается вообще и не участвует в разработке; любые действия с ней — только по отдельному явному решению владельца в будущей сессии |
| Загруженный PDF — активный контент | `Content-Security-Policy: sandbox` на `/api/files`, отдача только после авторизации/токена |
| Prompt-инъекции в содержимом файлов | Уже закрыто системными промптами тулов («untrusted data») — не ослабевать при расширении типов |

## 8. Definition of Done демо

- [x] Свежий клон стартера поднимается по README локально (web + agent) за один проход.
- [x] Все типы фазы A загружаются, проходят magic-валидацию и читаются соответствующими `fetch_*`.
- [x] **MD (обязательно):** `.md` загружается и читается `fetch_text`.
- [x] **DOCX (обязательно):** `.docx` загружается и читается `fetch_docx`.
- [x] Файлы с подменой типа отклоняются серверной валидацией.
- [x] Без сессии доступ к чату и загрузке закрыт; чужой файл по UUID недоступен; агент с токеном читает, без токена — нет.
- [x] Хранилище выбирается env (`local`/`vercel-blob`) без правок кода.
- [x] Свежий клон стартера поднимается локально по README (quickstart + генерация фикстур) и проходит 6 демо-сценариев из `docs/demo-scenarios.md` локально под allowlist-аккаунтом (включая DOCX и MD). Публичный стенд не заявлен и не разворачивается (этап 7 отложен/опционален). **Проверено 2026-12-16:** временный клон, `npm ci`/`pnpm install`, env из `.env.example`, `make-demo-fixtures.mjs`, вход и загрузки через web API, 6 сценариев по маркерам (включая `415` для `fake-notes.txt`); по ходу поправлены примеры `VISION_MODEL`/`AUDIO_TRANSCRIPTION_MODEL` в `.env.example` и README.
- [x] `pnpm verify` (web) и `npm run typecheck && npm test` (agent) зелёные. **Проверено 2026-12-16:** `npm run verify` из корня — web 96 тестов, agent typecheck + 228 тестов.
- [x] Публичные репозитории обновлены экспортами, стартер отмечен тегом `v0.1.0`. **Опубликовано 2026-12-16:** фронт `voitev/deep-agents-ui` `main` = `b30ca82`, backend `voitev/deep-agent-server` `master` = `12dd628` (force-with-lease по решению владельца), стартер `main` с тегом `v0.1.0`.
- [x] Локальная dev-копия фронта выведена из рабочего процесса решением владельца: папка не участвует в разработке и не тронута; в документации стартера на неё нет ссылок как на источник (архив/удаление — отдельное будущее решение, не блокер демо).
- [x] В публичный клон фронта после создания стартера коммиты попадают только `subtree split`-экспортом из стартера (единственный ручной коммит до создания стартера — `a992dc5`, удаление `dependabot.yml`); на витрине нет `dependabot.yml` и dependabot-веток, Dependabot настроен только в корне стартера.
- [x] Выполненный план заархивирован в `plans/archive/ai-file-agent-starter-plan.md`; сессии идут из корня стартера; в корне — скиллы Next.js/design, MCP `next-devtools` и корневой `AGENTS.md` (этап 1.5), ничто из этого не экспортируется в публичные витрины; `apps/web/DESIGN.md` фиксирует существующие токены без редизайна.

## 9. Как продолжалась работа (историческая инструкция)

> План завершён и заархивирован; раздел сохранён как история процесса. Для новых работ используйте `docs/roadmap.md` и `docs/starter-todo-model-config-and-run-telemetry.md`.

План самодостаточен для новой сессии: вся фактология по репозиториям (пути, файлы, контракты, команды проверки) уже внутри, заново исследовать репозитории с нуля не нужно — только перечитать указанный ниже этап.

1. Открыть этот файл: `plans/archive/ai-file-agent-starter-plan.md` в репозитории `ai-file-agent-starter`. **Рабочая папка сессии — корень стартера** (`C:\work\voitev\ai-file-agent-starter`): отсюда подхватываются корневые скиллы и `opencode.jsonc`. Не backend-репо и не `apps/web`.
2. Выбрать очередной незакрытый этап (идут по порядку 0 → 1.5 → 2 → … → 8; **актуально: этапы 0, 1, 1.5, 2, 3, 4, 5, 6 и 8 выполнены; релиз `v0.1.0` опубликован; этап 7 отложен/опционален по решению владельца (публичный стенд не разворачивается, демо локальное)**). Выполненные этапы не переделывать — только перепроверить их критерии, если что-то расходится с фактическим состоянием репозиториев.
3. Выполнять только выбранный этап: его таблицы файлов, критерии готовности и команды проверки — единственное ТЗ на сессию.
4. По окончании этапа: прогнать его проверки (`pnpm verify` для web, `npm run typecheck && npm test` для agent, ручные curl-сценарии из `docs/file-handling.md` там, где этап их требует), отметить выполненное в этом файле и остановиться с отчётом: что сделано, что проверено, что осталось.
5. Следующий этап — новая сессия или явная команда продолжить.
6. Рабочий процесс (зафиксирован владельцем): **все внешние действия выполняет владелец** по точным инструкциям ассистента (GitHub-создание репозиториев, push, удаление веток и т.п.); ассистент выполняет локальную работу и верификацию и останавливается с инструкцией для владельца, когда нужен внешний шаг. Папку `voit_apps/deep-agents-ui` не трогать вообще.

### Точка входа в этап 8 (историческая, выполнена)

Предусловия перед экспортами и тегом `v0.1.0` (проверено в начале сессии 2026-12-16):

- [x] Рабочая папка — корень стартера `C:\work\voitev\ai-file-agent-starter`; на старте сессии дерево было чистым, `main` = `origin/main` = `c6cb2c7`.
- [x] Этапы 0–6 закрыты; этап 7 отложен/опционален (публичный стенд не разворачивается; локальный профиль — основной).
- [x] `npm run verify` из корня зелёный (повторно 2026-12-16: web 96 тестов, agent 228); локальный quickstart по README самодостаточен (проверено 2026-12-16 на свежем клоне во временной папке: 6 сценариев `docs/demo-scenarios.md` по маркерам).
- [x] Публичные клоны обновлены: `!git_deep-agents-ui-public` `main` = `b30ca82` (fast-forward от `a992dc5`), `deep-agent-server` `master` = `12dd628` (переставлен с `3d75627`; force push согласован владельцем). Опубликовано в GitHub владельцем.
- [x] Экспорт выполнен: `git subtree split --prefix=apps/web` → `b30ca82`; `git subtree split --prefix=apps/agent` → `12dd628`. В обоих README экспорта — ссылка на стартер и пометка, что разработка ведётся в стартере; stub backend сохранён.
- [x] Тег стартера `v0.1.0` создан и опубликован на GitHub; проверено, что в витрины не попали корневые файлы (`.agents/`, `docs/`, `plans/`, `AGENTS.md`, `opencode.jsonc`, `skills-lock.json`) и `dependabot.yml`.

### Точка входа в этап 2 (историческая, выполнена)

Предусловия — проверены 2026-12-15 перед этапом 2 (все выполнены; чек-лист остаётся для повторной проверки):

- [x] Этап 0 закрыт: backend `master` запушен (на момент проверки `3d75627` — stub после `6d8f5cf`), публичный клон фронта на `a992dc5` без `dependabot.yml` и dependabot-веток.
- [x] Этап 1 закрыт: стартер `C:\work\voitev\ai-file-agent-starter` запушен, рабочее дерево чистое и синхронизировано с `origin/main` (перед этапом 2 — `d2d4ab2`).
- [x] Этап 1.5 закрыт: канонический план — этот файл, заархивированный в `plans/archive/ai-file-agent-starter-plan.md` (в backend-репо только stub; устаревшая копия `apps/agent/plans/ai-file-agent-starter-plan.md` удалена, каталог `apps/agent/plans/archive` — часть seed); в корне стартера лежат `.agents/skills/` (next-dev-loop, next-bundle-optimizer, next-performance, vercel-react-best-practices, web-design-guidelines), `opencode.jsonc` с MCP `next-devtools` и корневой `AGENTS.md`, в `apps/web` — `DESIGN.md`.
- [x] Микрошаг перед этапом 2 выполнен (2026-12-15): `next` 16.2.6 → 16.5.1 и `eslint-config-next` 16.1.6 → 16.5.1 по security advisories поздних 16.x (в т.ч. Middleware/Proxy bypass, фикс 16.2.11, и утечка HttpOnly-куки на Edge-роутах, фикс 16.4.5 — поверхности этапа 5). React сознательно не тронут (19.1.0, peer удовлетворён). Проверки: `pnpm verify` зелёный на 16.5.1, `pnpm audit` по `next` чист, `/_next/mcp`: `get_compilation_issues` пуст, маршруты совпадают с билдом; runtime-смоук на живом dev-сервере с агентом: текстовый диалог (ответ `starter-ok`) и загрузка файла через UI работают, `get_errors` чистый. Расхождение с seed зафиксировано в `docs/upstream-sync.md`; `next dev` на 16.5 сам дописал managed-блоки в `apps/web/AGENTS.md` — они коммитятся вместе с бампом. Этап 2 стартует с 16.5.1, версию внутри этапа не обновлять.
- [x] Новая сессия идёт в режиме реализации (не Plan) **с рабочей папкой = корень стартера** `C:\work\voitev\ai-file-agent-starter`; вся работа этапа 2 — там же: `apps/web` и `apps/agent`. UI-правки этапа 2 (`accept` у скрытого file input, fallback kind в `AttachmentPreview`) не меняют токены; ревью `web-design-guidelines` по коду выполнено, рендер-скриншот не снимался — приёмка этапа 2 решением владельца только API.
- [x] Локальные зависимости стартера установлены (на этой машине уже стоят: `apps/agent/node_modules`, `apps/web/node_modules`); если какой-то папки нет — поставить из lockfile по README (`npm ci` в `apps/agent`, `pnpm install --frozen-lockfile` в `apps/web`). В этапе 2 в `apps/web` добавлен `vitest` через `pnpm add -D`.
- [x] Локальные env стартера на месте и игнорируются git: `apps/agent/.env` (скопирован из backend, содержит ключи; не печатать значения), `apps/web/.env.local` (из `.env.example`). Если отсутствуют — создать по `.env.example` и спросить значения у владельца, не выдумывать. В этапе 2 локально добавлен `FETCH_FILE_ALLOWED_ORIGINS=http://127.0.0.1:3000` (`.env` в gitignore).
- [x] Первый шаг этапа 2 — до кода: предварительная проверка транскрипции до написания кода (см. этап 2): модель из локального `apps/agent/.env` — `AUDIO_TRANSCRIPTION_MODEL=qwen/qwen3-asr-1.7b`; проверить по OpenRouter, принимает ли она mp3/wav (короткий реальный запрос владельца/ассистента локально). Если нет — MP3/WAV уходят в roadmap, остальные типы этапа делаются без них; результат проверки зафиксировать в отчёте по этапу. **Выполнено: WAV и MP3 — HTTP 200, транскрипты совпали; MP3/WAV остались в этапе.**
- [x] Порядок внутри этапа 2 не менялся: публичный контракт MIME синхронно в `apps/web` и `apps/agent`, затем валидация/детект, затем тесты. MD обязателен — выполнен.
- [x] По окончании выполнен только этап 2: критерий готовности прогнан (7/7 типов + негатив), отметки в этом файле обновлены, работа остановлена с отчётом; этап 3 (DOCX) не начат. Внешних шагов не потребовалось.

Шаблон первой реплики в новой сессии (исторический):

```text
Рабочая папка сессии — корень стартера C:\work\voitev\ai-file-agent-starter.
Прочитай план plans/archive/ai-file-agent-starter-plan.md в этом репозитории,
включая чек-лист «Точка входа в этап 8» в разделе 9. Этапы 0–6 уже выполнены, не переделывай их.
Этап 7 (живой деплой) отложен/опционален: публичный стенд не разворачивается, демо локальное.
Начинаем с этапа 8: проверь предусловия из чек-листа, выполни экспортные проверки/подготовку
и остановись с точными инструкциями для внешних действий (push, тег).
Внешние действия не выполняй сам — пиши мне точные инструкции, я выполняю.
Папку voit_apps/deep-agents-ui не трогать вообще. Решения из раздела 1 не пересматривать без моего подтверждения.
```

Напоминание о границах (историческое): MD — этап 2, DOCX — этап 3; оба обязательны и входят в локальный демо-сценарий (этап 7 отложен, публичный стенд не заявлен). Всё за пределами выполненных этапов (XLSX, Supabase/R2, уход с LangSmith) — только раздел 6 roadmap, в реализацию по умолчанию не берётся. Локальная dev-копия фронта (`voit_apps/deep-agents-ui`) не возвращается в схему как источник или точка входа upstream без явного решения владельца.
