# Architecture Decision Records

**Язык:** Русский · [English](../../en/adr/README.md)

ADR фиксируют значимые архитектурные решения и их последствия. Формат — [MADR 4.0](https://adr.github.io/madr/), сокращённый до нужных разделов.

## Правила

- Один ADR — одно решение. Не смешивайте несколько тем.
- Номер выдаётся по порядку и не переиспользуется.
- Принятый ADR не переписывают. Изменение оформляется новым ADR, а старый получает статус `superseded by NNNN`.
- Статусы: `proposed`, `accepted`, `deprecated`, `superseded by NNNN`.
- В ADR важен контекст и компромиссы, а не пересказ кода.

## Индекс

| ADR                                      | Решение                                          | Статус   |
| ---------------------------------------- | ------------------------------------------------ | -------- |
| [0001](0001-pnpm-turborepo-monorepo.md)  | Монорепо на pnpm workspaces и Turborepo          | accepted |
| [0002](0002-rabbitmq-rpc.md)             | Межсервисный RPC через RabbitMQ                  | accepted |
| [0003](0003-prisma-per-service.md)       | Prisma и своя PostgreSQL на каждый сервис        | accepted |
| [0004](0004-shared-contracts-package.md) | Общий пакет контрактов                           | accepted |
| [0005](0005-api-gateway-single-entry.md) | api-gateway как единственная внешняя точка входа | accepted |
| [0006](0006-helm-kustomize-gitops.md)    | Helm, Kustomize и ArgoCD для деплоя              | accepted |
| [0007](0007-own-jwt-auth.md)             | Собственный JWT с ротацией refresh-токенов       | accepted |
| [0008](0008-testing-strategy.md)         | Unit, контракты и отложенный e2e                 | accepted |
| [0009](0009-extract-auth-service.md)     | Вынос auth-service из users-service              | accepted |
| [0010](0010-profiles-and-follows.md)     | Профили, подписки и смена identity               | accepted |
| [0011](0011-posts-feed-and-outbox.md)    | Посты, лента и transactional outbox              | accepted |
| [0012](0012-profile-privacy.md)          | Приватность профиля и видимость полей            | accepted |
| [0013](0013-rbac-administration.md)      | Администрирование RBAC и аудит                   | accepted |
| [0014](0014-rpc-resilience.md)           | Отказоустойчивость RPC                           | accepted |

## Шаблон

Новый ADR начинается с [template.md](template.md). Скопируйте файл, заполните разделы и добавьте строку в индекс.
