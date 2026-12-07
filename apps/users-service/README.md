# users-service

NestJS-сервис identity, паролей, профилей и подписок. Наружу не смотрит: HTTP оставлен для health-проб, бизнес-операции идут через RabbitMQ RPC.

## Зона ответственности

- `users` — email, username, `password_hash`, профиль и счётчики подписок.
- `follows` — подписки между пользователями.
- argon2id для паролей.
- Выпуск сессий не выполняет: после проверки пароля вызывает `auth.issueSession` в auth-service.

Токены, refresh-сессии, RBAC и приватный ключ живут в auth-service. Схема и решение — [ADR 0010](../../docs/ru/adr/0010-profiles-and-follows.md).

## RPC

Регистрация и вход:

- `users.register`, `users.login`, `users.changePassword`.

Identity:

- `users.identity.findById` — вызывается auth-service при refresh;
- `users.identity.change` — смена email/username с проверкой пароля, отзывом сессий и выпуском новой пары токенов.

Профиль и подписки:

- `users.profile.get`, `users.profile.me`, `users.profile.update`;
- `users.follow`, `users.unfollow`;
- `users.followers.list`, `users.following.list`;
- `users.search`.

Паттерны и zod-схемы лежат в `@social-network/contracts`. Контракты — источник истины для типов запросов и ответов.

## Переменные окружения

| Переменная     | Назначение                               |
| -------------- | ---------------------------------------- |
| `DATABASE_URL` | PostgreSQL базы `users`                  |
| `RABBITMQ_URL` | подключение к RabbitMQ                   |
| `PORT`         | HTTP-порт health-проб, по умолчанию 3002 |
| `LOG_LEVEL`    | уровень pino                             |
| `NODE_ENV`     | окружение                                |

Локально файл создаёт `make dev-env`.

## Миграции

```bash
pnpm --filter users-service exec prisma migrate dev
pnpm --filter users-service exec prisma migrate deploy
pnpm --filter users-service exec prisma generate
```

В compose миграции выполняет отдельный job `users-migrate`. Счётчики подписок денормализованы: источник истины — `follows`, при расхождении их нужно пересчитать из таблицы.

## Тесты

```bash
pnpm --filter users-service test
```

Покрыты регистрация и логин, компенсация при недоступном auth-service, смена пароля и identity, профиль, подписки, счётчики, cursor-пагинация, поиск и health-проверки.
