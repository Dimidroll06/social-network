# Базы данных

**Язык:** Русский · [English](../en/database.md)

У каждого сервиса своя PostgreSQL-база. Сервисы не ходят в чужие базы, внешних ключей между базами нет. Идентификаторы — UUIDv7, генерируются Prisma. Время хранится в UTC.

## users

База сервиса `users-service`.

```mermaid
erDiagram
    USER {
        uuidv7 id PK
        string email UK
        string username
        string password_hash
        timestamp created_at
        timestamp updated_at
    }
```

Миграция: `apps/users-service/prisma/migrations`. Схема: `apps/users-service/prisma/schema.prisma`.

## posts

База сервиса `posts-service`.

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
```

`USER` на диаграмме — логическая ссылка. Физически таблицы `users` в базе `posts` нет. `user_id` хранится как UUID без внешнего ключа, поэтому линии к `USER` показывают связи на уровне приложения.

`like_count` — денормализованный счётчик. Источник истины — таблица `likes`. Обновлять счётчик планируется в одной транзакции с лайком, а в M1 перевести на outbox и события.

Составной ключ `(user_id, post_id)` не даёт поставить лайк дважды. Удаление поста каскадно удаляет лайки.

Миграция: `apps/posts-service/prisma/migrations`. Схема: `apps/posts-service/prisma/schema.prisma`.

## Правила

- Миграции создаются только через `prisma migrate dev`, применяются через `prisma migrate deploy` в отдельном job.
- Схема каждого сервиса независима. Общие данные передаются через RPC или события, а не через общую таблицу.
- Денормализованные счётчики пересчитываются из источника истины.
- Время создания и обновления задаётся на стороне БД или Prisma, не клиентом.

## Планируемые изменения

- `users`: `follows` (подписки), `refresh_tokens` или хранение refresh в Redis, поля профиля и аватара.
- `posts`: медиа-вложения, мягкое удаление, индексы под ленту.
- Служебные таблицы outbox и idempotency keys в обеих базах.
