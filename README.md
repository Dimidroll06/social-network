# social-network

Учебный SRE-проект: twitter-подобная соцсеть. Микросервисы на NestJS, React-фронтенд, RabbitMQ, PostgreSQL. Дальше — Kubernetes, ArgoCD, GitLab CI/CD, Prometheus, Grafana, Loki, Tempo, MinIO и ранбуки.

- соцсеть X (ранее Twitter), заблокирована на территории РФ

## Документация

- [Дорожная карта и TODO](TODO.md)
- [Документация: русская](docs/ru/README.md) · [English](docs/en/README.md)
- [Архитектура](docs/ru/architecture.md)
- [ADR](docs/ru/adr/README.md)
- [Структура монорепо](docs/ru/monorepo.md)
- [Схемы баз данных](docs/ru/database.md)

## Стек

- `apps/web` — React 19, Vite, nginx.
- `apps/api-gateway` — NestJS, HTTP и RabbitMQ, единственная внешняя точка входа.
- `apps/auth-service` — NestJS, Prisma, PostgreSQL, владелец токенов, сессий, RBAC и приватного ключа подписи.
- `apps/users-service` — NestJS, Prisma, PostgreSQL, владелец identity, паролей и профилей.
- `apps/posts-service` — NestJS, Prisma, PostgreSQL.
- `packages/contracts` — общие очереди, RPC-паттерны и типы.
- `packages/auth` — RS256 JWT и общие ключи Redis.
- Redis — refresh-сессии и denylist access-токенов.
- pnpm workspaces и Turborepo для сборки.

## Аутентификация

`auth-service` выдаёт access-токен на 15 минут и refresh на 7 дней с ротацией. Access подписан RS256; остальные сервисы проверяют его публичным ключом. Refresh-сессии и denylist лежат в Redis.

`users-service` владеет identity и паролями: регистрация, логин и смена пароля идут туда. После проверки argon2id он просит `auth-service` выпустить сессию. `auth-service` владеет ролями, permissions и приватным ключом; `refresh` и `logout` обслуживает он же.

Права проверяются по permissions, а не по коду роли. В claims едут роли и permissions; gateway использует глобальный `JwtAuthGuard` и `PermissionsGuard`. Внутренние сервисы могут спросить права через `auth.checkPermission`.

Локальные ключи создаёт `make auth-keys`, он же кладёт base64-значения в `.env`. `make up` и `make dev` вызывают его сами. Ключи лежат в `.secrets/` и в Git не попадают.

Маршруты auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `GET /api/auth/me`.

Профиль и подписки: `GET /api/users/me`, `PATCH /api/users/me`, `PATCH /api/users/me/identity`, `GET /api/users/search?q=`, `GET /api/users/:username`, `GET /api/users/:username/followers`, `GET /api/users/:username/following`, `POST /api/users/:username/follow`, `DELETE /api/users/:username/follow`. Чтение требует `profile:read`, изменение профиля и identity — `profile:write`.

## Быстрый старт

Нужны Docker с Compose и GNU Make. `make up` сам создаст `.env` из `.env.example`.

```bash
make up
```

Web: `http://localhost:8080`. API идёт через тот же nginx по пути `/api`.

Проверка состояния API:

```bash
make health
```

При `make dev` пробы сервисов доступны напрямую: `http://localhost:3002/health/ready`, `http://localhost:3003/health/ready` и `http://localhost:3004/health/ready`.

Остановка:

```bash
make down
```

`make help` показывает все цели. `COMPOSE` можно переопределить, если используется `docker-compose`.

## Разработка

```bash
make install      # pnpm install
make dev          # инфраструктура в Docker + pnpm dev
make check        # lint + check-types + format:check
make ci           # make check + make build, как в CI
make test         # unit-тесты и проверки контрактов
make test FORCE=--force  # то же с очисткой Turbo-кеша
```

`make dev` поднимает PostgreSQL, RabbitMQ и Redis через `deploy/compose/dev.yaml`, публикует порты 5433, 5434, 5435, 5672 и 6379 и пишет отдельные `.env` в `apps/auth-service`, `apps/users-service`, `apps/api-gateway`, `apps/posts-service` и `apps/web`. Затем запускается `pnpm dev` в watch-режиме.

Те же команды без Makefile:

```bash
pnpm install
pnpm dev          # все приложения в watch-режиме
pnpm build        # сборка
pnpm check-types
pnpm lint
pnpm format:check
pnpm check        # lint + check-types + format:check
pnpm test         # unit-тесты и проверки контрактов
```
