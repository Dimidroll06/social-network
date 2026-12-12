# Базы данных

**Язык:** Русский · [English](../en/database.md)

У каждого сервиса своя PostgreSQL-база. Сервисы не ходят в чужие базы, внешних ключей между базами нет. Идентификаторы — UUIDv7, генерируются Prisma. Время хранится в UTC.

## auth

База сервиса `auth-service`. Здесь только RBAC: роли, permissions и их связи. Пользователей и паролей нет.

```mermaid
erDiagram
    ROLE ||--o{ USER_ROLE : "granted to"
    ROLE ||--o{ ROLE_PERMISSION : "bundles"
    PERMISSION ||--o{ ROLE_PERMISSION : "included in"

    ROLE {
        uuidv7 id PK
        string code UK
        string name
        boolean is_system
    }
    PERMISSION {
        uuidv7 id PK
        string code UK
        string description
    }
    USER_ROLE {
        uuidv7 user_id PK
        uuidv7 role_id PK, FK
    }
    ROLE_PERMISSION {
        uuidv7 role_id PK, FK
        uuidv7 permission_id PK, FK
    }
    ROLE_AUDIT {
        uuidv7 id PK
        uuidv7 actor_id
        string action
        string target_type
        string target_id
        jsonb before
        jsonb after
        timestamp created_at
    }
```

`user_roles.user_id` — UUID пользователя из базы `users`, без внешнего ключа. Ссылочную целостность держит приложение: при удалении identity users-service вызывает `auth.removeUser`.

`roles` — наборы permissions. Сид создаёт две системные роли: `user` и `admin`. `admin` получает все permissions, `user` — всё, кроме `admin:manage`. Код не проверяет код роли, только permissions из JWT.

`role_audit` — журнал изменений RBAC. Колонки: `actor_id` (кто изменил, UUID пользователя без FK), `action` (`role.create`, `role.update`, `role.delete`, `user.roles.set`), `target_type` (`role` или `user`), `target_id` (UUID роли или пользователя), `before` и `after` (JSONB-снимки), `created_at`. Индексы — по `created_at` и по `(target_type, target_id)`. Запись пишется в той же транзакции, что и изменение.

Миграции: `20261207000000_rbac_init` и `20261212000000_role_audit`. Схема: `apps/auth-service/prisma/schema.prisma`.

Refresh-сессии и denylist в PostgreSQL не хранятся. Они лежат в Redis с TTL: `auth:refresh:{jti}`, `auth:refresh:user:{userId}`, `auth:refresh:used:{jti}`, `auth:access:denied:{jti}`, `auth:user:revoked-after:{userId}`.

## users

База сервиса `users-service`. Identity, пароли, профиль, приватность и подписки.

```mermaid
erDiagram
    USER ||--o{ FOLLOW : "follows"
    USER ||--o{ FOLLOW : "is followed by"

    USER {
        uuidv7 id PK
        string email UK
        string username UK
        string username_lower UK
        string password_hash
        string display_name
        string bio
        date birthday
        boolean is_private
        Audience display_name_visibility
        Audience bio_visibility
        Audience birthday_visibility
        Audience follow_lists_visibility
        int followers_count
        int following_count
        timestamp created_at
        timestamp updated_at
    }
    FOLLOW {
        uuidv7 follower_id PK, FK
        uuidv7 following_id PK, FK
        timestamp created_at
    }
```

`email` уникален и хранится в нижнем регистре. `username` сохраняет регистр, введённый пользователем, а `username_lower` — уникальный ключ для поиска и подписок. Пара `username` + `username_lower` не даёт зарегистрировать `Alice` и `alice` как разных пользователей.

`display_name`, `bio` и `birthday` — необязательные поля профиля. Дате рождения разрешён возраст от 13 до 120 лет. Аватар появится в M2 вместе с S3.

Приватность хранится в `users`: `is_private` и четыре колонки аудитории — `display_name_visibility`, `bio_visibility`, `birthday_visibility`, `follow_lists_visibility`. Тип `Audience` — enum `everyone`, `friends`, `nobody`. По умолчанию имя и bio видны всем, день рождения — друзьям, списки подписок — всем. `friends` означает взаимную подписку, правила видимости считает приложение.

Поиск использует расширение `pg_trgm` и GIN-индексы `users_username_lower_trgm_idx` и `users_display_name_trgm_idx` по `username_lower` и `display_name`. Алиасы старых username намеренно не ведутся: при смене имени старое значение освобождается, а identity всегда определяется по `id`.

`follows` — подписки. Составной ключ `(follower_id, following_id)` запрещает дубль, `CHECK` запрещает подписку на себя. Удаление пользователя каскадно удаляет его подписки в обе стороны.

`followers_count` и `following_count` — денормализованные счётчики. Follow и unfollow меняют подписку и оба счётчика одной транзакцией. Источник истины — `follows`; при расхождении счётчики пересчитываются из него.

`password_hash` — argon2id. Хеш не покидает сервис: auth-service получает только `id`, `email`, `username` и `created_at` через `users.identity.findById`.

RBAC-таблиц здесь нет: миграция `20261207000000_drop_rbac` удалила `roles`, `permissions`, `role_permissions`, `user_roles`. Миграция `20261208000000_profiles_follows` добавила профиль, `username_lower`, счётчики и `follows`. Миграция `20261212000000_privacy_visibility` добавила enum `Audience`, колонки приватности, `pg_trgm` и GIN-индексы. Схема: `apps/users-service/prisma/schema.prisma`.

## posts

База сервиса `posts-service`. Посты, лайки, лента и служебные таблицы outbox.

```mermaid
erDiagram
    USER ||--o{ POST : "writes"
    USER ||--o{ LIKE : "places"
    POST ||--o{ LIKE : "has"

    USER {
        uuidv7 id PK
        string email UK
        string username
        string password_hash
        timestamp created_at
        timestamp updated_at
    }
    POST {
        uuidv7 id PK
        uuidv7 user_id FK
        string text
        int like_count
        timestamp created_at
        timestamp updated_at
    }
    LIKE {
        uuidv7 user_id PK, FK
        uuidv7 post_id PK, FK
        timestamp created_at
    }
    OUTBOX_EVENT {
        uuidv7 id PK
        uuidv7 aggregate_id
        string event_type
        jsonb payload
        timestamp occurred_at
        timestamp published_at
        int attempts
        string last_error
        timestamp created_at
    }
    PROCESSED_EVENT {
        uuidv7 event_id PK
        timestamp processed_at
    }
```

`USER` на диаграмме — логическая ссылка. Физически таблицы `users` в базе `posts` нет. `user_id` хранится как UUID без внешнего ключа, поэтому линии к `USER` показывают связи на уровне приложения.

Лента и профиль читаются по индексу `posts_user_id_created_at_id_idx` на `(user_id, created_at DESC, id DESC)`. Он же задаёт порядок cursor-пагинации: `created_at`, затем `id`.

`like_count` — денормализованный счётчик. Источник истины — таблица `likes`. Лайк и анлайк пишут строку `likes` и событие в `outbox_events` одной транзакцией. Счётчик обновляет consumer через события, поэтому `like_count` сходится с `likes` в конечном счёте и может отставать. Сверка — `posts.reconcileLikeCounts`.

Составной ключ `(user_id, post_id)` и `skipDuplicates` не дают поставить лайк дважды. Удаление поста каскадно удаляет лайки.

`outbox_events` хранит событие до публикации: `aggregate_id` (id поста), `event_type`, `payload` (JSONB), `occurred_at`, `published_at`, `attempts`, `last_error`. Индекс `(published_at, created_at)` помогает relay выбирать неопубликованные события. `processed_events` хранит `event_id` обработанных событий и отсекает повторную доставку.

Миграции: `20261127081229_init` и `20261212000000_posts_m1`. Схема: `apps/posts-service/prisma/schema.prisma`.

## Правила

- Миграции создаются только через `prisma migrate dev`, применяются через `prisma migrate deploy` в отдельном job.
- Схема каждого сервиса независима. Общие данные передаются через RPC или события, а не через общую таблицу.
- Денормализованные счётчики пересчитываются из источника истины.
- Время создания и обновления задаётся на стороне БД или Prisma, не клиентом.

## Планируемые изменения

- `users`: аватар в M2.
- `posts`: медиа-вложения и мягкое удаление.
- Отдельные таблицы idempotency keys там, где появится создание ресурсов по ключу клиента.
