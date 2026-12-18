# Архитектура

**Язык:** Русский · [English](../en/architecture.md)

Документ описывает текущее устройство системы и целевое направление. Решения, стоящие за архитектурой, вынесены в [ADR](adr/README.md). Структура каталогов — в [monorepo.md](monorepo.md), схемы данных — в [database.md](database.md).

## 1. Назначение и границы

`social-network` — учебный SRE-проект: twitter-подобная соцсеть. Цель не в полноте продукта, а в полном цикле эксплуатации: контейнеры, Kubernetes, GitOps, CI/CD, наблюдаемость, алерты, бэкапы и ранбуки.

Что входит в систему:

- регистрация, аутентификация, профили, приватность и подписки;
- посты, лайки и лента;
- администрирование ролей и аудит изменений;
- HTTP API для браузера;
- PostgreSQL и RabbitMQ как инфраструктура данных;
- контейнерная и Kubernetes-эксплуатация.

Что пока не входит:

- realtime и WebSocket;
- медиа и S3 — запланированы в M2;
- рекомендации, поиск и полнотекстовый индекс;
- мобильные клиенты.

Ограничения проекта: один разработчик, один узел, локальный кластер, нет публичного домена и внешнего DNS. Целевая топология — одноузловой VPS с k3s, фактически всё запускается локально.

## 2. C4 L1 — контекст

```mermaid
flowchart LR
    user["Пользователь<br/>браузер"]

    subgraph system["social-network"]
        web["web<br/>React + nginx"]
        gateway["api-gateway<br/>NestJS"]
        auth["auth-service<br/>NestJS"]
        users["users-service<br/>NestJS"]
        posts["posts-service<br/>NestJS"]
        mq[("RabbitMQ")]
        authdb[("PostgreSQL<br/>auth")]
        usersdb[("PostgreSQL<br/>users")]
        postsdb[("PostgreSQL<br/>posts")]
        redis[("Redis<br/>sessions")]
    end

    user -->|"HTTP :8080"| web
    web -->|"proxy /api"| gateway
    gateway -->|"RPC auth.*"| mq
    gateway -->|"RPC users.*"| mq
    gateway -->|"RPC posts.*"| mq
    mq --> auth
    mq --> users
    mq --> posts
    auth --> authdb
    auth --> redis
    users --> usersdb
    posts --> postsdb
```

Внешние акторы и системы:

- пользователь работает только с web;
- браузер не знает про микросервисы и очереди;
- наружу публикуется один порт web, API идёт по относительному `/api`.

## 3. C4 L2 — контейнеры

```mermaid
flowchart TB
    subgraph frontend["frontend network"]
        web["web<br/>nginx :8080<br/>SPA + /api proxy"]
    end

    subgraph backend["backend network (internal)"]
        gateway["api-gateway<br/>HTTP :3001<br/>queue api-gateway"]
        auth["auth-service<br/>queue auth-service<br/>HTTP :3004"]
        users["users-service<br/>queue users-service<br/>HTTP :3002"]
        posts["posts-service<br/>queue posts-service<br/>HTTP :3003"]
        mq[("RabbitMQ<br/>:5672")]
        authdb[("PostgreSQL<br/>auth")]
        usersdb[("PostgreSQL<br/>users")]
        postsdb[("PostgreSQL<br/>posts")]
        redis[("Redis<br/>:6379")]
        migrator["migrator jobs<br/>prisma migrate deploy"]
    end

    browser["Браузер"] --> web
    web -->|"/api"| gateway
    gateway -->|"auth.refresh<br/>auth.logout<br/>auth.roles.*<br/>auth.audit.list"| mq
    gateway -->|"users.register<br/>users.login<br/>users.profile.*<br/>users.privacy.update<br/>users.summaries"| mq
    gateway -->|"posts.*<br/>posts.feed<br/>posts.like<br/>posts.unlike"| mq
    mq --> auth
    mq --> users
    mq --> posts
    auth --> authdb
    auth --> redis
    auth -->|"users.identity.findById"| mq
    users --> usersdb
    posts --> postsdb
    posts -->|"users.feed.sources<br/>users.canView.content"| mq
    posts -->|"auth.checkPermission"| mq
    migrator --> authdb
    migrator --> usersdb
    migrator --> postsdb
```

| Контейнер       | Ответственность                                            | Интерфейсы           | Данные               |
| --------------- | ---------------------------------------------------------- | -------------------- | -------------------- |
| `web`           | SPA, статика, прокси `/api`                                | HTTP :8080           | нет                  |
| `api-gateway`   | единственная внешняя точка API, валидация, auth, агрегация | HTTP :3001, RabbitMQ | нет                  |
| `auth-service`  | токены, refresh-сессии, denylist, RBAC, API ролей и аудит  | RabbitMQ, `auth.*`   | PostgreSQL `auth`    |
| `users-service` | identity, пароли, профили, приватность, подписки           | RabbitMQ, `users.*`  | PostgreSQL `users`   |
| `posts-service` | посты, лента, лайки, outbox                                | RabbitMQ, `posts.*`  | PostgreSQL `posts`   |
| `RabbitMQ`      | транспорт RPC и событий                                    | AMQP :5672           | очереди              |
| `Redis`         | refresh-сессии, denylist, rate limit и RPC-идемпотентность | RESP :6379           | ключи с TTL          |
| `PostgreSQL`    | хранилище сервисов                                         | SQL :5432            | три независимые базы |

Общий код лежит в `packages/contracts`: имена очередей, RPC-паттерны и типы сообщений. Бизнес-логики и моделей данных там нет. `packages/auth` содержит каркас-независимые подпись и проверку JWT, которыми пользуются auth-service и api-gateway. `packages/rpc` даёт `ResilientRpcClient` с таймаутом, retry, circuit breaker, дедлайнами и идемпотентностью через Redis; недоступный сервис он сводит к ошибке `service_unavailable`. Сервисы подключают `RpcServerModule.forRoot()` и не настраивают interceptor'ы, pipe и Redis вручную.

## 4. Потоки

### 4.1 HTTP-запрос

1. Браузер вызывает `http://localhost:8080/api/...`.
2. nginx отдаёт статику или проксирует `/api` в `api-gateway:3001`.
3. Gateway валидирует запрос, проверяет JWT и превращает его в RPC-вызов.
4. RabbitMQ доставляет сообщение в очередь нужного сервиса.
5. Сервис читает или пишет свою PostgreSQL и возвращает ответ.
6. Gateway собирает ответ и отдаёт JSON.

### 4.2 Проверка готовности

```mermaid
sequenceDiagram
    participant B as Браузер
    participant W as web/nginx
    participant G as api-gateway
    participant Q as RabbitMQ
    participant S as users-service
    participant DB as PostgreSQL

    B->>W: GET /api/health/ready
    W->>G: proxy /health/ready
    G->>Q: users.readiness
    Q->>S: deliver
    S->>DB: SELECT 1
    DB-->>S: ok
    S-->>Q: response
    Q-->>G: response
    G-->>W: 200 + checks
    W-->>B: JSON
```

`GET /health/services` проверяет доступность auth, users и posts через ping. `GET /health/ready` дополнительно проверяет БД и возвращает `503`, если хотя бы один сервис не готов. Таймаут проверки — 3 секунды.

Сервисы отдают пробы и напрямую: `GET /health/live` и `GET /health/ready` на портах `3004` (auth), `3002` (users) и `3003` (posts). Liveness не зависит от внешних ресурсов, readiness проверяет подключение к своей БД.

### 4.3 Аутентификация и авторизация

```mermaid
sequenceDiagram
    participant B as Браузер
    participant G as api-gateway
    participant Q as RabbitMQ
    participant U as users-service
    participant A as auth-service
    participant R as Redis
    participant UDB as PostgreSQL users
    participant ADB as PostgreSQL auth

    B->>G: POST /api/auth/login
    G->>Q: users.login
    Q->>U: deliver
    U->>UDB: найти пользователя по email
    U->>U: проверить argon2id
    U->>Q: auth.issueSession
    Q->>A: deliver
    A->>ADB: роли и permissions
    A->>R: сохранить refresh (jti, sid)
    A-->>U: access + refresh + permissions
    U-->>G: сессия
    G-->>B: 200
    B->>G: GET /api/auth/me + Bearer access
    G->>G: проверить RS256 и denylist
    G-->>B: 200
```

Access-токен подписан приватным ключом auth-service и живёт 15 минут. В claims лежат `sub`, `sid`, `jti`, роли и permissions. Gateway проверяет подпись публичным ключом, затем смотрит в Redis denylist по `jti` и общую метку отзыва пользователя. База и auth-service на каждый запрос не нужны.

Refresh-токен живёт 7 дней. Маршрут `POST /auth/refresh` идёт в auth-service: он атомарно забирает `jti` из Redis, запрашивает актуальный identity у users-service по `users.identity.findById`, пересобирает permissions из своей БД и выдаёт новую пару с тем же `sid`. Повторное использование старого refresh трактуется как компрометация: все сессии пользователя отзываются.

Регистрация и логин идут в users-service: он владеет email, username и password_hash. Пароли хешируются argon2id. После проверки пароля users-service вызывает `auth.issueSession`; на регистрации auth-service выдаёт роль `user`. Если выпуск сессии не удался, users-service удаляет identity и роль best-effort.

`POST /auth/logout` и `POST /auth/refresh` — публичные маршруты gateway, `POST /auth/change-password` требует access-токен и идёт в users-service. Остальные маршруты проходят через глобальный `JwtAuthGuard`. Доступ к операциям проверяет `PermissionsGuard` по декоратору `@RequirePermissions`. Роли — только наборы permissions, код не сравнивает `role === 'admin'`.

При смене пароля users-service обновляет hash и вызывает `auth.revokeUserSessions`. auth-service удаляет refresh-сессии и ставит метку `revoked-after`. Gateway отклоняет access-токены, выпущенные раньше этой метки. Внутренние сервисы могут проверить права через `auth.checkPermission`.

Администрирование ролей живёт в auth-service. Gateway отдаёт `/admin/roles`, `/admin/permissions`, `/admin/users/:userId/roles` и `/admin/audit`; все маршруты требуют `admin:manage`. Создание, изменение и удаление роли пишут запись в `role_audit` в той же транзакции. Системные роли `user` и `admin` удалять нельзя, снять последнего администратора тоже нельзя. Аудит отдаёт cursor-пагинацию и фильтры по `targetType` и `targetId`.

Профиль и подписки обслуживает users-service. `GET /users/:username` отдаёт публичный профиль без email, `GET /users/me` — свой профиль с email. `PATCH /users/me` меняет `display_name`, `bio` и `birthday`. Поиск идёт по `users.search`, списки подписчиков и подписок — по `users.followers.list` и `users.following.list`. Follow и unfollow — идемпотентные операции, которые в одной транзакции меняют `follows` и оба счётчика. Приватность — отдельная настройка: `PATCH /users/me/privacy` меняет `isPrivate` и аудитории полей, а профиль отдаёт `relationship`, `canViewPosts` и `canViewFollowLists`.

`PATCH /users/me/identity` меняет email и username после проверки текущего пароля. Gateway получает новую пару токенов: users-service отзывает старые сессии через `auth.revokeUserSessions` и выпускает новую через `auth.issueSession`. Старые access-токены перестают работать по метке отзыва, новые содержат актуальные email и username.

### 4.4 Посты, лента и лайки

```mermaid
sequenceDiagram
    participant B as Браузер
    participant G as api-gateway
    participant Q as RabbitMQ
    participant P as posts-service
    participant U as users-service
    participant DB as PostgreSQL posts

    B->>G: GET /api/feed
    G->>Q: posts.feed
    Q->>P: deliver
    P->>P: проверить post:read
    P->>Q: users.feed.sources
    Q->>U: deliver
    U-->>P: userIds
    P->>DB: SELECT posts ORDER BY created_at DESC, id DESC
    DB-->>P: page + nextCursor
    P-->>G: PostPage
    G->>Q: users.summaries
    Q->>U: deliver
    U-->>G: авторы
    G-->>B: 200 + PostViewPage
```

`posts-service` хранит посты и лайки. Создание, изменение и удаление проверяют `post:create`, `post:update` и `post:delete`; менять или удалять пост может только автор, иначе `posts.forbidden`. Чтение проверяет `post:read`.

Лента собирается из своих постов и постов подписок. Gateway не знает состав ленты: posts-service спрашивает `users.feed.sources`, добавляет `viewerId` и выбирает посты по `user_id IN (...)`. Приватный автор попадает в источники, только если зритель — его друг. Публикации профиля отдаёт `GET /users/:username/posts`; gateway сначала проверяет `canViewPosts`.

Cursor-пагинация идёт по `(created_at DESC, id DESC)`. Курсор — id последнего поста, ответ несёт `nextCursor`. Страница читается `limit + 1`; лишняя запись только говорит, что есть следующая страница.

Лайк и анлайк идемпотентны. Повторный лайк не создаёт дубль и не меняет счётчик: составной ключ и `skipDuplicates` гасят повтор. `likeCount` в ответе считается по таблице `likes`, а денормализованное поле `posts.like_count` обновляется через outbox и может отставать.

### 4.5 Приватность профиля

Приватность задаётся на пользователя: `isPrivate` и четыре аудитории — `displayNameVisibility`, `bioVisibility`, `birthdayVisibility`, `followListsVisibility`. Значения — `everyone`, `friends`, `nobody`. Настройки меняет `PATCH /users/me/privacy`, владелец читает их в `GET /users/me`.

`friends` — взаимная подписка: зритель подписан на автора и автор на зрителя. Follow остаётся немедленным, заявок нет. Поле `relationship` принимает `self`, `friend`, `follower`, `following`, `none`.

Правила:

- `isPrivate` скрывает посты и поля профиля от всех, кроме владельца и друзей;
- аудитория поля дополнительно ограничивает `display_name`, `bio` и `birthday`;
- `followListsVisibility` скрывает списки подписок и оба счётчика;
- скрытые поля приходят как `null`, скрытые списки дают `profile.hidden`.

Gateway отдаёт `canViewPosts` и `canViewFollowLists`, чтобы клиент не повторял правила. users-service считает подписчиков и подписки, posts-service проверяет доступ к постам через `users.canView.content`. Username-алиасы не ведутся: при смене username старое имя освобождается, identity — это `id`.

### 4.6 Асинхронные события и outbox

```mermaid
sequenceDiagram
    participant P as posts-service
    participant DB as PostgreSQL posts
    participant R as outbox relay
    participant Q as RabbitMQ
    participant C as consumer

    P->>DB: BEGIN
    P->>DB: INSERT / DELETE likes
    P->>DB: INSERT outbox_events
    P->>DB: COMMIT
    R->>DB: SELECT ... WHERE published_at IS NULL
    R->>Q: emit post.liked / post.unliked
    R->>DB: UPDATE outbox_events SET published_at
    Q->>C: deliver
    C->>DB: INSERT processed_events (dedup)
    C->>DB: UPDATE posts SET like_count = like_count ± 1
```

Лайк пишет `likes` и `outbox_events` одной транзакцией. Отдельный relay раз в `OUTBOX_POLL_INTERVAL_MS` выбирает неопубликованные события батчем, публикует их в очередь `posts-service` и ставит `published_at`. Ошибки копятся в `attempts` и `last_error`; после `OUTBOX_MAX_ATTEMPTS` событие помечается опубликованным и больше не блокирует очередь.

Consumer читает `post.liked` и `post.unliked`, проверяет payload схемой `postLikeEventSchema` и пишет `event_id` в `processed_events` с `skipDuplicates`. Повторная доставка не меняет счётчик. `like_count` — денормализованное поле: оно сходится с `likes` в конечном счёте, а расхождение чинит `posts.reconcileLikeCounts`.

### 4.7 RPC: дедлайны, ретраи и идемпотентность

`ResilientRpcClient` отправляет payload в конверте с `meta: { requestId, deadlineAt, attempt }`. `RpcServerModule` во всех RPC-сервисах глобально подключает `RpcServerInterceptor`, `RpcEnvelopePipe` и `RmqAckInterceptor`: pipe достаёт исходный payload, поэтому контроллеры не знают о конверте, а сообщения без конверта продолжают работать.

Gateway на входе HTTP-запроса выставляет дедлайн через `RpcClientModule` (10 секунд по умолчанию). Клиент наследует его через `AsyncLocalStorage`, ограничивает им каждую попытку и не ждёт паузу перед ретраем, если она не влезает в остаток. Задержка ретрая растёт экспоненциально с equal jitter; число повторов ограничено и на клиенте, и на одном вызове `send`. Истёкший дедлайн даёт `deadline_exceeded` и HTTP `504`.

Один логический `send` генерирует один `requestId` для всех ретраев. Серверный interceptor атомарно занимает ключ `rpc:idempotency:{pattern}:{requestId}` в Redis. Повторный запрос после завершения получает сохранённый результат без вызова handler'а; дубль в процессе получает `request_in_progress`; ошибка handler'а освобождает ключ. Если Redis недоступен, изменяющий запрос не выполняется и возвращает `service_unavailable`. Ключ завершённого запроса живёт сутки, ключ в процессе — минуту. Добавление нового RPC-сервиса требует только импорта `RpcServerModule.forRoot()` и `REDIS_URL`; новый gateway — `RpcClientModule.forRoot()`.

## 5. Владение данными

- У каждого сервиса своя база и своя Prisma-схема.
- Кросс-сервисных JOIN и внешних ключей между базами нет.
- Идентификаторы — UUIDv7, генерируются на стороне приложения.
- `posts` хранит `user_id` как UUID без FK. Ссылочная целостность — ответственность приложения.
- Денормализованные счётчики пересчитываются из источника истины.
- Общие данные передаются через RPC или события, а не через общую таблицу.
- `users` хранит identity и `password_hash`. `auth` хранит RBAC и `user_roles.user_id` как UUID без FK на users.
- `auth.role_audit` пишет, кто и что изменил в ролях и назначениях; запись идёт в одной транзакции с изменением.
- `posts.outbox_events` и `posts.processed_events` обеспечивают надёжную публикацию и дедупликацию событий.
- `users` хранит настройки приватности. Видимость полей вычисляет приложение, SQL не знает про зрителя.
- Поиск использует `pg_trgm` и GIN-индексы по `username_lower` и `display_name`.
- Пароли и токены не пересекают границу сервисов: auth-service не видит `password_hash`, users-service не видит приватный ключ.
- Refresh-сессии и denylist access-токенов живут в Redis, а не в PostgreSQL. Они короткоживущие, ключи привязаны к id токена и истекают сами.

## 6. Развёртывание

Сейчас:

- Docker Compose из `compose.yaml` и `deploy/compose/*`;
- сети `frontend` и `backend`, `backend` объявлена `internal`;
- миграции выполняются отдельными job-контейнерами до старта сервисов;
- образы собираются из `Dockerfile.nest` и `Dockerfile.vite`.

Целевое состояние:

- k3s или kind/k3d локально;
- umbrella Helm-чарт для своих сервисов и сторонних компонентов;
- Kustomize `base` и `overlays/dev|prod` для отличий окружений;
- ArgoCD синхронизирует overlays, сторонние чарты ставит отдельными Applications;
- секреты через External Secrets, а не в values;
- миграции — Job с ArgoCD PreSync hook.

Подробности — в [ADR 0006](adr/0006-helm-kustomize-gitops.md) и [monorepo.md](monorepo.md).

## 7. Надёжность и наблюдаемость

Уже есть:

- graceful shutdown в Nest-сервисах;
- структурные JSON-логи (pino) во всех Nest-сервисах;
- health и readiness через RabbitMQ и HTTP-пробы `GET /health/live`, `GET /health/ready` у users/posts;
- durable-очереди и ручные подтверждения (`noAck: false`);
- `RpcServerModule` из `packages/rpc` централизованно подключает ack/nack, распаковку конверта, проброс дедлайна и идемпотентность;
- ограничение prefetch (`prefetchCount: 10`);
- таймауты, дедлайны, backoff с джиттером, лимит ретраев и circuit breaker в `packages/rpc`; недоступный сервис сводится к `service_unavailable`;
- ключи идемпотентности RPC в Redis: завершённый повтор получает сохранённый ответ;
- outbox relay и дедупликация событий в posts-service;
- сверка счётчиков подписок и лайков по запросу администратора;
- healthcheck-и PostgreSQL и RabbitMQ в Compose.

Запланировано:

- OpenTelemetry: трейсы, метрики, логи, Collector как gateway;
- SLO и алерты с `runbook_url`.

## 8. Безопасность

- Наружу смотрит только web; `backend` — internal network.
- Секреты приходят из env и не хранятся в Git.
- Собственный JWT на RS256. Приватный ключ есть только у auth-service, остальные сервисы проверяют токен публичным ключом.
- Пароли — argon2id. Параметры хеширования подобраны под интерактивный логин.
- Permissions и роли — в claims. Роли собраны из permissions в БД, код проверяет permissions.
- API администрирования требует `admin:manage`. Системные роли защищены от удаления, последнего администратора снять нельзя, изменения пишутся в `role_audit`.
- Gateway отвечает за CORS, rate limiting на Redis и единый формат ошибок. Лимит по умолчанию — 100 запросов в минуту, у auth свой лимит; превышение даёт `429 too_many_requests`.
- OpenAPI собирается из zod-схем. Gateway отдаёт `/docs` (снаружи `/api/docs`), JSON — `/docs-json` (`/api/docs-json`).
- Redis хранит refresh-сессии, denylist и счётчики rate limit. Ключи имеют TTL, при перезапуске Redis активные сессии теряются — это осознанный компромисс для учебного проекта.
- В Kubernetes — NetworkPolicy default-deny, PodSecurity restricted, минимальный RBAC.

## 9. Компромиссы

- RPC через RabbitMQ проще HTTP-вызовов в эксплуатации, но даёт слабую типизацию ошибок и требует дисциплины контрактов.
- Один gateway — простая точка входа и одновременно единая точка отказа. Пока это приемлемо: сервисов мало, нагрузка учебная.
- Своя БД на сервис усложняет отчётность и консистентность, но фиксирует границы и готовит почву для независимого масштабирования.
- Монорепо ускоряет изменения контрактов, но со временем потребует дисциплины по владению пакетами.
- Follow немедленный, поэтому закрытый аккаунт всё равно получает подписчиков без подтверждения. Контент скрыт, но заявок и ручного approve нет.
- `like_count` обновляется асинхронно и может отставать от `likes`. Это плата за отсутствие двойной записи и за устойчивость к падению RabbitMQ.
- Username не алиасится: после смены старая ссылка ломается. Зато identity — это `id`, а старое имя освобождается для других.
- Compose остаётся основным локальным сценарием, Kubernetes — целевым. Расхождение между ними нужно контролировать.

## 10. Связанные документы

- [ADR](adr/README.md)
- [Структура монорепо](monorepo.md)
- [Базы данных](database.md)
- [Тестирование](testing.md)
- [Дорожная карта](../../TODO.md)
