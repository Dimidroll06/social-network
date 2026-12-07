# 0009. Вынос auth-service из users-service

**Язык:** Русский · [English](../../en/adr/0009-extract-auth-service.md)

- **Статус:** accepted
- **Дата:** 2026-12-07
- **Контекст:** [Архитектура](../architecture.md), [ADR 0007](0007-own-jwt-auth.md), [ADR 0005](0005-api-gateway-single-entry.md)

## Контекст и проблема

После M1 регистрация, логин, RBAC, refresh-сессии и подпись JWT жили в users-service. Любая проверка прав или выпуск токена нагружала тот же процесс, что и работа с профилями. Второй потребитель токенов уже появился — api-gateway, а дальше права понадобятся posts-service и фоновым воркерам.

Совмещение нагрузок мешает масштабировать их независимо. Проверка токенов нужна на каждом запросе и растёт вместе с трафиком. Профили и подписки растут вместе с числом пользователей и не требуют той же модели масштабирования.

## Рассматриваемые варианты

1. Оставить auth в users-service. Меньше сервисов, но токены и профили делят процесс, БД и лимиты. Второй потребитель вынужден ходить в сервис пользователей.
2. Полный auth-сервис с паролями и identity. Классическая схема, но требует переноса email, username и password_hash либо дублирования данных между базами.
3. Отдельный auth-service только для токенов, сессий и RBAC. Пароли и identity остаются в users-service. auth-service становится внутренним центром прав, к которому обращаются другие сервисы.

## Решение

Выбран третий вариант.

users-service остаётся владельцем email, username, профиля и password_hash. Регистрация, логин и смена пароля выполняются там же: сервис проверяет пароль argon2id и только потом просит auth-service выпустить сессию.

auth-service владеет:

- таблицами `roles`, `permissions`, `role_permissions`, `user_roles`;
- приватным ключом RS256 и выпуском access/refresh-токенов;
- refresh-сессиями и denylist в Redis;
- операциями `issueSession`, `refresh`, `logout`, `revokeUserSessions`, `assignRole`, `removeUser`, `checkPermission`.

Контракты RPC лежат в `packages/contracts`:

- `auth.*` — вызовы auth-service;
- `users.register`, `users.login`, `users.changePassword`, `users.identity.findById` — вызовы users-service.

Маршруты gateway распределены по владельцу операции: `register`, `login`, `change-password` идут в users-service, `refresh` и `logout` — в auth-service. Проверка access-токена остаётся локальной в gateway по публичному ключу и denylist. Это дешевле RPC на каждый запрос.

Регистрация распределённая: users-service создаёт identity и вызывает `auth.issueSession` с выдачей роли `user`. Если auth-service не смог выпустить сессию, users-service удаляет identity и роль best-effort. Полноценной транзакции между базами нет.

## Последствия

Проще: auth-нагрузка масштабируется отдельно от профилей. Приватный ключ остаётся в одном сервисе, а потребители токенов продолжают проверять подпись локально. RBAC меняется без выкатки users-service.

Сложнее: две базы вместо одной, регистрация нетранзакционна, refresh зависит от доступности users-service. Логин делает дополнительный RPC. Пароли остаются в базе users-service — это осознанный компромисс ради простой модели identity.

Data migration не пишется: проект pre-production, локальные volume пересоздаются. В production-сценарии понадобился бы разовый импорт password_hash и user_roles.

## Ссылки

- [Архитектура](../architecture.md)
- [Базы данных](../database.md)
- [Структура монорепо](../monorepo.md)
- [ADR 0007](0007-own-jwt-auth.md)
