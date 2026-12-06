# Архитектура

**Язык:** Русский · [English](../en/architecture.md)

Документ описывает текущее устройство системы и целевое направление. Решения, стоящие за архитектурой, вынесены в [ADR](adr/README.md). Структура каталогов — в [monorepo.md](monorepo.md), схемы данных — в [database.md](database.md).

## 1. Назначение и границы

`social-network` — учебный SRE-проект: twitter-подобная соцсеть. Цель не в полноте продукта, а в полном цикле эксплуатации: контейнеры, Kubernetes, GitOps, CI/CD, наблюдаемость, алерты, бэкапы и ранбуки.

Что входит в систему:

- регистрация, аутентификация, профили и подписки;
- посты, лайки и лента;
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
        users["users-service<br/>NestJS"]
        posts["posts-service<br/>NestJS"]
        mq[("RabbitMQ")]
        usersdb[("PostgreSQL<br/>users")]
        postsdb[("PostgreSQL<br/>posts")]
        redis[("Redis<br/>sessions")]
    end

    user -->|"HTTP :8080"| web
    web -->|"proxy /api"| gateway
    gateway -->|"RPC users.*"| mq
    gateway -->|"RPC posts.*"| mq
    mq --> users
    mq --> posts
    users --> usersdb
    posts --> postsdb
    users --> redis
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
        users["users-service<br/>queue users-service<br/>no HTTP port"]
        posts["posts-service<br/>queue posts-service<br/>no HTTP port"]
        mq[("RabbitMQ<br/>:5672")]
        usersdb[("PostgreSQL<br/>users")]
        postsdb[("PostgreSQL<br/>posts")]
        redis[("Redis<br/>:6379")]
        migrator["migrator jobs<br/>prisma migrate deploy"]
    end

    browser["Браузер"] --> web
    web -->|"/api"| gateway
    gateway -->|"users.ping<br/>users.readiness"| mq
    gateway -->|"posts.ping<br/>posts.readiness"| mq
    mq --> users
    mq --> posts
    users --> usersdb
    users --> redis
    posts --> postsdb
    migrator --> usersdb
    migrator --> postsdb
```

| Контейнер       | Ответственность                                            | Интерфейсы           | Данные               |
| --------------- | ---------------------------------------------------------- | -------------------- | -------------------- |
| `web`           | SPA, статика, прокси `/api`                                | HTTP :8080           | нет                  |
| `api-gateway`   | единственная внешняя точка API, валидация, auth, агрегация | HTTP :3001, RabbitMQ | нет                  |
| `users-service` | пользователи, auth, RBAC, профили, подписки                | RabbitMQ, `users.*`  | PostgreSQL `users`   |
| `posts-service` | посты, лайки, лента                                        | RabbitMQ, `posts.*`  | PostgreSQL `posts`   |
| `RabbitMQ`      | транспорт RPC и будущих событий                            | AMQP :5672           | очереди              |
| `Redis`         | refresh-сессии и denylist access-токенов                   | RESP :6379           | ключи с TTL          |
| `PostgreSQL`    | хранилище сервисов                                         | SQL :5432            | две независимые базы |

Общий код лежит в `packages/contracts`: имена очередей, RPC-паттерны и типы сообщений. Бизнес-логики и моделей данных там нет. `packages/auth` содержит каркас-независимые подпись и проверку JWT, которыми пользуются users-service и api-gateway.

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

`GET /health/services` проверяет доступность сервисов через ping. `GET /health/ready` дополнительно проверяет БД и возвращает `503`, если хотя бы один сервис не готов. Таймаут проверки — 3 секунды.

Сервисы отдают пробы и напрямую: `GET /health/live` и `GET /health/ready` на портах `3002` (users) и `3003` (posts). Liveness не зависит от внешних ресурсов, readiness проверяет подключение к своей БД.

### 4.3 Аутентификация и авторизация

```mermaid
sequenceDiagram
    participant B as Браузер
    participant G as api-gateway
    participant Q as RabbitMQ
    participant U as users-service
    participant R as Redis
    participant DB as PostgreSQL

    B->>G: POST /api/auth/login
    G->>Q: users.auth.login
    Q->>U: deliver
    U->>DB: найти пользователя по email
    U->>U: проверить argon2id
    U->>R: сохранить refresh (jti, sid)
    U-->>G: access + refresh + permissions
    G-->>B: 200
    B->>G: GET /api/auth/me + Bearer access
    G->>G: проверить RS256 и denylist
    G-->>B: 200
```

Access-токен подписан приватным ключом и живёт 15 минут. В claims лежат `sub`, `sid`, `jti`, роли и permissions. Gateway проверяет подпись публичным ключом, затем смотрит в Redis denylist по `jti` и общую метку отзыва пользователя. База и users-service на каждый запрос не нужны.

Refresh-токен живёт 7 дней. При обновлении users-service атомарно забирает `jti` из Redis и выдаёт новую пару с тем же `sid`. Повторное использование старого refresh трактуется как компрометация: все сессии пользователя отзываются.

Логин, регистрация и refresh — публичные HTTP-маршруты. Остальные проходят через глобальный `JwtAuthGuard`. Доступ к операциям проверяет `PermissionsGuard` по декоратору `@RequirePermissions`. Роли — только наборы permissions, код не сравнивает `role === 'admin'`.

При смене пароля users-service отзывает все refresh-сессии и ставит метку `revoked-after` для пользователя. Gateway отклоняет access-токены, выпущенные раньше этой метки.

### 4.4 Асинхронные события

Лайки и счётчики в M1 планируется перевести на outbox: сервис пишет событие в свою БД в одной транзакции с изменением и публикует его отдельным воркером. Это убирает двойную запись «БД + очередь» и даёт повторную доставку.

## 5. Владение данными

- У каждого сервиса своя база и своя Prisma-схема.
- Кросс-сервисных JOIN и внешних ключей между базами нет.
- Идентификаторы — UUIDv7, генерируются на стороне приложения.
- `posts` хранит `user_id` как UUID без FK. Ссылочная целостность — ответственность приложения.
- Денормализованные счётчики пересчитываются из источника истины.
- Общие данные передаются через RPC или события, а не через общую таблицу.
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
- durable-очереди и подтверждения (`noAck: false`);
- ограничение prefetch (`prefetchCount: 10`);
- healthcheck-и PostgreSQL и RabbitMQ в Compose.

Запланировано:

- OpenTelemetry: трейсы, метрики, логи, Collector как gateway;
- таймауты, retry и circuit breaker для RPC;
- SLO и алерты с `runbook_url`.

## 8. Безопасность

- Наружу смотрит только web; `backend` — internal network.
- Секреты приходят из env и не хранятся в Git.
- Планируется собственный JWT: короткий access, refresh с ротацией.
- Сейчас: собственный JWT на RS256. Приватный ключ есть только у users-service, остальные сервисы проверяют токен публичным ключом.
- Пароли — argon2id. Параметры хеширования подобраны под интерактивный логин.
- Permissions и роли — в claims. Роли собраны из permissions в БД, код проверяет permissions.
- Gateway отвечает за CORS, rate limiting и единый формат ошибок.
- Redis хранит refresh-сессии и denylist. Ключи имеют TTL, при перезапуске Redis активные сессии теряются — это осознанный компромисс для учебного проекта.
- В Kubernetes — NetworkPolicy default-deny, PodSecurity restricted, минимальный RBAC.

## 9. Компромиссы

- RPC через RabbitMQ проще HTTP-вызовов в эксплуатации, но даёт слабую типизацию ошибок и требует дисциплины контрактов.
- Один gateway — простая точка входа и одновременно единая точка отказа. Пока это приемлемо: сервисов мало, нагрузка учебная.
- Своя БД на сервис усложняет отчётность и консистентность, но фиксирует границы и готовит почву для независимого масштабирования.
- Монорепо ускоряет изменения контрактов, но со временем потребует дисциплины по владению пакетами.
- Compose остаётся основным локальным сценарием, Kubernetes — целевым. Расхождение между ними нужно контролировать.

## 10. Связанные документы

- [ADR](adr/README.md)
- [Структура монорепо](monorepo.md)
- [Базы данных](database.md)
- [Дорожная карта](../../TODO.md)
