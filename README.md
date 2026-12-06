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
- `apps/users-service` — NestJS, Prisma, PostgreSQL, владелец auth и приватного ключа подписи.
- `apps/posts-service` — NestJS, Prisma, PostgreSQL.
- `packages/contracts` — общие очереди, RPC-паттерны и типы.
- `packages/auth` — RS256 JWT и общие ключи Redis.
- Redis — refresh-сессии и denylist access-токенов.
- pnpm workspaces и Turborepo для сборки.

## Аутентификация

`users-service` выдаёт access-токен на 15 минут и refresh на 7 дней с ротацией. Access подписан RS256; остальные сервисы проверяют его публичным ключом. Refresh-сессии и denylist лежат в Redis.

Права проверяются по permissions, а не по коду роли. В claims едут роли и permissions; gateway использует глобальный `JwtAuthGuard` и `PermissionsGuard`.

Локальные ключи создаёт `make auth-keys`, он же кладёт base64-значения в `.env`. `make up` и `make dev` вызывают его сами. Ключи лежат в `.secrets/` и в Git не попадают.

Маршруты: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `GET /api/auth/me`.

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

При `make dev` пробы сервисов доступны напрямую: `http://localhost:3002/health/ready` и `http://localhost:3003/health/ready`.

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
make test         # unit-тесты и проверки контрактов, Turbo-кеш очищается
```

`make dev` поднимает PostgreSQL, RabbitMQ и Redis через `deploy/compose/dev.yaml`, публикует порты 5433, 5434, 5672 и 6379 и пишет отдельные `.env` в `apps/users-service`, `apps/api-gateway`, `apps/posts-service` и `apps/web`. Затем запускается `pnpm dev` в watch-режиме.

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
