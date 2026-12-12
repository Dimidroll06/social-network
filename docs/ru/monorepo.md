# Структура монорепо

**Язык:** Русский · [English](../en/monorepo.md)

Репозиторий на pnpm workspaces, сборка и кэш через Turborepo. Приложения лежат в `apps/`, общий код — в `packages/`. Инфраструктура и документация вынесены отдельно.

```text
social-network/
├── apps/
│   ├── web/                  React + Vite, статика через nginx
│   ├── api-gateway/          HTTP-точка входа, RPC-клиент к сервисам
│   ├── auth-service/         токены, refresh-сессии, RBAC (RPC)
│   ├── users-service/        identity, пароли, профили (RPC)
│   └── posts-service/        посты и лайки (RPC)
├── packages/
│   ├── auth/                 RS256 JWT, общие ключи Redis
│   ├── contracts/            очереди, RPC-паттерны, общие типы
│   └── rpc/                  таймауты, retry и circuit breaker для RPC
├── deploy/
│   ├── compose/              infra, backend, frontend, networks
│   └── nginx/                конфиг nginx для web
├── infra/                    (планируется) Kubernetes и GitOps
│   ├── helm/social-network/  umbrella-чарт: шаблоны и values сервисов
│   ├── kustomize/base/       helmCharts и общие ресурсы
│   ├── kustomize/overlays/   dev и prod
│   └── argocd/               app-of-apps, ApplicationSet
├── docs/                     архитектура, БД, ADR, ранбуки
├── compose.yaml              include для deploy/compose/*
├── Dockerfile.nest           общий образ для Nest-сервисов
├── Dockerfile.vite           образ web
├── turbo.json                граф задач и кэш
├── pnpm-workspace.yaml       список workspace-пакетов
└── TODO.md                   дорожная карта
```

## Приложения

### web

- Стек: React 19, Vite, TypeScript, react-router, ESLint.
- Отдаётся nginx. SPA fallback на `index.html`, ассеты кэшируются на год.
- Запросы к API идут на относительный `/api`, nginx проксирует их в api-gateway.
- Порт контейнера: `8080`. Наружу публикуется через `WEB_PORT`, по умолчанию `8080`.

### api-gateway

- Стек: NestJS, HTTP + RabbitMQ-транспорт, Redis.
- Единственный сервис, который смотрит наружу. Валидация, auth, rate limiting, CORS, агрегация ответов.
- Проверяет access-токен публичным ключом и denylist в Redis.
- Rate limit хранится в Redis. OpenAPI и Swagger UI отдаются по `/docs`, наружу — `/api/docs`.
- Агрегирует посты с авторами из users-service и обслуживает админские маршруты.
- Health: `GET /health/services`, `GET /health/ready`.
- Порт: `3001`. Очередь: `api-gateway`.

### auth-service

- Стек: NestJS, Prisma, PostgreSQL `auth`, Redis.
- Отвечает за выпуск и проверку токенов, refresh-сессии, denylist и RBAC.
- Очередь: `auth-service`. RPC-паттерны: `auth.issueSession`, `auth.refresh`, `auth.logout`, `auth.revokeUserSessions`, `auth.assignRole`, `auth.removeUser`, `auth.checkPermission`, `auth.roles.list`, `auth.roles.create`, `auth.roles.update`, `auth.roles.delete`, `auth.permissions.list`, `auth.userRoles.get`, `auth.userRoles.set`, `auth.audit.list`, `auth.ping`, `auth.readiness`.
- HTTP health: `GET /health/live`, `GET /health/ready`. Порт: `3004`.
- Своя БД с ролями, permissions и журналом `role_audit`. Единственный владелец приватного ключа подписи. Паролей и email не хранит.
- При refresh запрашивает identity у users-service через `users.identity.findById`.

### users-service

- Стек: NestJS, Prisma, PostgreSQL `users`.
- Отвечает за identity, пароли, профили, приватность и подписки. Регистрация, логин, смена пароля и identity выполняются здесь.
- Очередь: `users-service`. RPC-паттерны: `users.register`, `users.login`, `users.changePassword`, `users.identity.findById`, `users.identity.change`, `users.profile.get`, `users.profile.me`, `users.profile.update`, `users.privacy.update`, `users.follow`, `users.unfollow`, `users.followers.list`, `users.following.list`, `users.search`, `users.summaries`, `users.feed.sources`, `users.canView.content`, `users.maintenance.reconcileCounters`, `users.ping`, `users.readiness`.
- HTTP health: `GET /health/live`, `GET /health/ready`. Порт: `3002`.
- Своя БД, чужие таблицы не читает. Приватного ключа и Redis у сервиса нет; сессию выпускает auth-service.

### posts-service

- Стек: NestJS, Prisma, PostgreSQL `posts`.
- Отвечает за посты, лайки и ленту.
- Очередь: `posts-service`. RPC-паттерны: `posts.create`, `posts.get`, `posts.update`, `posts.delete`, `posts.feed`, `posts.user.list`, `posts.like`, `posts.unlike`, `posts.reconcileLikeCounts`, `posts.ping`, `posts.readiness`.
- Лайки пишутся в outbox, счётчик обновляет consumer через `processed_events`.
- HTTP health: `GET /health/live`, `GET /health/ready`. Порт: `3003`.
- Своя БД, ссылки на пользователей хранит как UUID без внешнего ключа.

## Общий пакет

`@social-network/contracts` — единственный источник истины по межсервисному общению.

- `common.ts`: `QUEUES`, `SERVICE_NAMES`, типы ping/readiness, `RpcMessage`.
- `auth.ts`: роли, permissions, claims, `AuthPrincipal`/`AuthContext`, коды ошибок, `RpcResult`.
- `auth-rpc.ts`: `AUTH_SERVICE`, `AuthPatterns`, `AuthMessages`, `authContract`, администрирование RBAC и аудит.
- `profiles.ts`: профиль, приватность, `Audience`, `users.summaries`, `users.feed.sources`, `users.canView.content`.
- `users.ts`: `USERS_SERVICE`, `UsersPatterns`, `UsersMessages`, `usersContract`.
- `posts.ts`: `POSTS_SERVICE`, `PostsPatterns`, `PostsMessages`, `postsContract`, события лайков.

`@social-network/auth` — каркас-независимые подпись и проверка JWT на RS256, `AuthTokenError` и ключи Redis. Пакет не знает про Nest и Prisma.

`@social-network/rpc` — общий клиент RabbitMQ RPC. Добавляет таймаут, retry на транспортные ошибки, circuit breaker и единый `RpcUnavailableError`. Его используют gateway, auth-service, users-service и posts-service.

Правило: меняешь контракт — меняешь пакет и оба конца. Сервисы не импортируют код друг друга.

## Kubernetes: Helm + Kustomize

Разделение простое: Helm шаблонизирует, Kustomize описывает окружения.

- `infra/helm/social-network` — umbrella-чарт приложений. Общие шаблоны Deployment, Service, Ingress, HPA, PDB, ServiceMonitor и values на каждый сервис.
- `infra/kustomize/base` — инфлирует umbrella-чарт через `helmCharts` и добавляет общие ресурсы.
- `infra/kustomize/overlays/dev` — MinIO в кластере, один реплей, локальные хосты.
- `infra/kustomize/overlays/prod` — внешний S3, реплики, ресурсы, другие теги образов.
- `infra/argocd` — app-of-apps и ApplicationSet, которые указывают на overlays.

Правило: Helm values содержат только общее. Всё, что отличается между окружениями, задаётся kustomize-патчами: реплики, ресурсы, ingress-хосты, image-теги, S3-endpoint.

Сторонние компоненты (ingress-nginx, cert-manager, CloudNativePG, RabbitMQ, kube-prometheus-stack, Loki, Tempo, ArgoCD) ставятся Helm-чартами через отдельные ArgoCD Applications.

ArgoCD собирает overlays с `kustomize.buildOptions: --enable-helm`. Миграции БД — отдельный Job с ArgoCD PreSync hook, Helm-хуки не используются.

Локальная проверка:

```bash
kustomize build --enable-helm infra/kustomize/overlays/dev
kubectl apply -k infra/kustomize/overlays/dev
```

## Границы

- Браузер общается только с web и api-gateway.
- api-gateway — единственный, кто знает про HTTP и RPC одновременно.
- auth-service, users-service и posts-service не публикуют HTTP наружу. Основной интерфейс — RabbitMQ; HTTP-порт нужен только для health-проб.
- Каждый сервис владеет своей БД. Кросс-сервисных JOIN и внешних ключей нет.
- Общие типы живут в `packages/contracts`, общие бизнес-модели — нет.

## Команды

Makefile — основной вход, `make help` показывает цели.

```bash
make up               # собрать и запустить стек в Docker
make down             # остановить и удалить контейнеры
make logs             # логи, SERVICE=web для одного сервиса
make shell SERVICE=api-gateway
make health           # /api/health/ready
make check            # lint + check-types + format:check
make ci               # make check + make build, как в CI
make test             # unit-тесты и проверки контрактов
make test FORCE=--force  # то же с очисткой Turbo-кеша
make migrate          # prisma migrate deploy в контейнерах
```

Локальная разработка:

```bash
make dev              # инфраструктура в Docker + pnpm dev
```

`make dev` использует `deploy/compose/dev.yaml`: публикует Postgres на 5433/5434/5435 и RabbitMQ на 5672, пишет `apps/*/.env` с отдельными `DATABASE_URL`. Обычный `docker compose up` этот файл не подключает.

Те же команды без Makefile:

```bash
pnpm install          # зависимости
pnpm dev              # turbo run dev
pnpm build            # сборка всех пакетов
pnpm check-types      # tsc --noEmit
pnpm lint             # oxlint и eslint с --deny-warnings
pnpm format:check     # prettier --check
pnpm check            # lint + check-types + format:check
```

После старта web доступен на `http://localhost:8080`, API — через `http://localhost:8080/api`.

## Docker-образы

`Dockerfile.nest` собирает любой Nest-сервис через `--build-arg SERVICE_NAME=<name>`:

1. `pruner` — `turbo prune` оставляет только нужный сервис и его зависимости.
2. `installer` — установка зависимостей по урезанному lockfile и сборка.
3. `production` — `pnpm prune --prod`.
4. `migrator` — цель для `prisma migrate deploy`.
5. `runner` — финальный образ, non-root пользователь, только `dist` и prod-зависимости.

`Dockerfile.vite` собирает web и кладёт статику в `nginx-unprivileged`.
