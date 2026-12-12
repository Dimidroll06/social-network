# Тестирование

**Язык:** Русский · [English](../en/testing.md)

## Уровни

Unit-тесты лежат рядом с кодом в `src/**/*.spec.ts`. Они проверяют контроллеры, сервисы, health-индикаторы и схемы окружения без БД и RabbitMQ. Внешние зависимости подменяются заглушками.

Контрактные тесты живут в `packages/contracts/src/**/*.spec.ts`. Пакет содержит zod-схемы запросов и ответов. Схемы — рантайм-источник истины, TypeScript-типы выводятся из них. Тесты фиксируют имена очередей и паттернов, проверяют полноту карт `authContract`, `usersContract` и `postsContract`, принимают валидные ответы сервисов и отклоняют неверные.

Контроллеры сервисов в unit-тестах парсят свои ответы теми же схемами. Если форма ответа разойдётся с контрактом, тест упадёт.

Покрытие по пакетам:

- `packages/auth` — подпись и проверка RS256, чужой ключ, истёкший токен, неверный `type`, issuer и audience, преобразование claims в `AuthPrincipal`.
- `packages/rpc` — успешный вызов, retry после сбоя транспорта, типизированная ошибка после исчерпания попыток, открытие circuit breaker после порога отказов, ack и nack в `RmqAckInterceptor`.
- `auth-service` — выпуск сессии с выдачей роли, ротация refresh с запросом identity у users-service, повторное использование refresh, logout, отзыв сессий, проверка permission, схемы env. Администрирование: требование `admin:manage`, CRUD ролей, защита системных ролей, защита последнего администратора, запись в `role_audit`.
- `users-service` — регистрация и логин, argon2id, компенсация при ошибке auth-service, смена пароля, identity RPC, профиль и его обновление, подписки и счётчики, cursor-пагинация списков, поиск, смена email/username с перевыпуском сессии, схемы env. Приватность и связи: матрица `relationship`, видимость полей по аудиториям, `summaries`, `feedSources`, `canViewContent`, сверка счётчиков.
- `posts-service` — CRUD постов и проверка авторства, источники ленты, cursor-пагинация, идемпотентные лайки, outbox relay, дедупликация в consumer, fallback на `auth.checkPermission`, сверка `like_count`.
- `api-gateway` — `JwtAuthGuard`, `PermissionsGuard` в режимах `all` и `any`, denylist в Redis, маршрутизация auth, users, posts и admin-операций, posts-контроллер с обогащением авторов, privacy- и admin-маршруты, новые маппинги ошибок, Redis throttler, OpenAPI-документ.
- `web` — только lint и build. Своего набора unit-тестов у фронтенда пока нет.

Redis и RabbitMQ в этих тестах не поднимаются: зависимости подменяются заглушками, ключи генерируются в памяти.

Каждый сервис подключает `test/setup-nest-logs.ts` через `setupFilesAfterEnv`. Файл перехватывает `warn`, `error` и `fatal` у `Logger` и бросает исключение. Тест падает на неожиданном логе Nest, а не только на проваленном assert. Логи, которые тест проверяет намеренно, перехватываются через `jest.spyOn` внутри самого теста.

## Команды

```bash
pnpm test                  # unit и контракты во всех пакетах
pnpm --filter auth-service test
pnpm --filter users-service test
pnpm --filter posts-service test
pnpm --filter api-gateway test
pnpm --filter @social-network/auth test
pnpm --filter @social-network/contracts test
pnpm --filter @social-network/rpc test
make test                  # то же через Makefile
make test FORCE=--force    # без кеша Turbo
```

`pnpm test` отдаёт результаты из кеша Turbo, если входные файлы не менялись. `make test` по умолчанию тоже использует кеш. Для честного прогона добавь `FORCE=--force`: Makefile удалит `.turbo/cache` перед запуском. Очистить кеш отдельно можно через `make cache-clean`.

Turborepo собирает зависимости контрактов и генерирует Prisma-клиент перед тестами. Отдельно запускать `pnpm build` или `pnpm db:generate` не нужно.

## CI

Workflow `.github/workflows/tests.yml` запускает `make test FORCE=--force` на каждый pull request и push в `main`. Флаг обязателен: CI не должен отдавать результаты из кеша. Джоба `all-tests` объединяет результат и служит обязательным чеком.

В GitHub: Settings → Branches → правило для `main` → Require status checks to pass → выбрать `Tests / All tests`. Чек появляется в списке после первого прогона workflow.

## Что отложено

e2e на Testcontainers остаётся вне объёма M1. Сценарий регистрация → пост → лайк → лента пока не автоматизирован. Docker для тестов не нужен.
