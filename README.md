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
- `apps/users-service` — NestJS, Prisma, PostgreSQL.
- `apps/posts-service` — NestJS, Prisma, PostgreSQL.
- `packages/contracts` — общие очереди, RPC-паттерны и типы.
- pnpm workspaces и Turborepo для сборки.

## Быстрый старт

Нужен Docker с Compose.

```bash
cp .env.example .env
docker compose up --build
```

Web: `http://localhost:8080`. API идёт через тот же nginx по пути `/api`.

Проверка состояния API:

```bash
curl http://localhost:8080/api/health/services
curl http://localhost:8080/api/health/ready
```

## Разработка

```bash
pnpm install
pnpm dev          # все приложения в watch-режиме
pnpm build        # сборка
pnpm check-types
pnpm lint
pnpm format:check
pnpm check        # lint + check-types + format:check
```
