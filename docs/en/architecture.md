# Architecture

**Language:** English · [Русский](../ru/architecture.md)

This document describes how the system is built today and where it is heading. The decisions behind the architecture live in [ADR](adr/README.md). Directory layout is in [monorepo.md](monorepo.md), data schemas are in [database.md](database.md).

## 1. Purpose and scope

`social-network` is a learning SRE project: a Twitter-like social network. The goal is not product completeness but the full operations cycle: containers, Kubernetes, GitOps, CI/CD, observability, alerts, backups, and runbooks.

In scope:

- sign-up, authentication, profiles, privacy, and follows;
- posts, likes, and the feed;
- role administration and audit;
- HTTP API for the browser;
- PostgreSQL and RabbitMQ as data infrastructure;
- container and Kubernetes operations.

Out of scope for now:

- realtime and WebSocket;
- media and S3 — planned for M2;
- recommendations, search, and full-text index;
- mobile clients.

Project constraints: one developer, one node, a local cluster, no public domain, and no external DNS. The target topology is a single-node VPS with k3s; in practice everything runs locally.

## 2. C4 L1 — context

```mermaid
flowchart LR
    user["User<br/>browser"]

    subgraph system["social-network"]
        web["web<br/>React + nginx"]
        gateway["api-gateway<br/>NestJS"]
        auth["auth-service<br/>NestJS"]
        users["users-service<br/>NestJS"]
        posts["posts-service<br/>NestJS"]
        mq[("RabbitMQ")]
        authdb[("PostgreSQL<br/>auth")]
        usersdb[("PostgreSQL<br/>users")]
        postsdb[("PostgreSQL<br/>posts")]
        redis[("Redis<br/>sessions")]
    end

    user -->|"HTTP :8080"| web
    web -->|"proxy /api"| gateway
    gateway -->|"RPC auth.*"| mq
    gateway -->|"RPC users.*"| mq
    gateway -->|"RPC posts.*"| mq
    mq --> auth
    mq --> users
    mq --> posts
    auth --> authdb
    auth --> redis
    users --> usersdb
    posts --> postsdb
```

External actors and systems:

- the user only talks to web;
- the browser knows nothing about microservices or queues;
- only the web port is published, and the API lives under the relative `/api` path.

## 3. C4 L2 — containers

```mermaid
flowchart TB
    subgraph frontend["frontend network"]
        web["web<br/>nginx :8080<br/>SPA + /api proxy"]
    end

    subgraph backend["backend network (internal)"]
        gateway["api-gateway<br/>HTTP :3001<br/>queue api-gateway"]
        auth["auth-service<br/>queue auth-service<br/>HTTP :3004"]
        users["users-service<br/>queue users-service<br/>HTTP :3002"]
        posts["posts-service<br/>queue posts-service<br/>HTTP :3003"]
        mq[("RabbitMQ<br/>:5672")]
        authdb[("PostgreSQL<br/>auth")]
        usersdb[("PostgreSQL<br/>users")]
        postsdb[("PostgreSQL<br/>posts")]
        redis[("Redis<br/>:6379")]
        migrator["migrator jobs<br/>prisma migrate deploy"]
    end

    browser["Browser"] --> web
    web -->|"/api"| gateway
    gateway -->|"auth.refresh<br/>auth.logout<br/>auth.roles.*<br/>auth.audit.list"| mq
    gateway -->|"users.register<br/>users.login<br/>users.profile.*<br/>users.privacy.update<br/>users.summaries"| mq
    gateway -->|"posts.*<br/>posts.feed<br/>posts.like<br/>posts.unlike"| mq
    mq --> auth
    mq --> users
    mq --> posts
    auth --> authdb
    auth --> redis
    auth -->|"users.identity.findById"| mq
    users --> usersdb
    posts --> postsdb
    posts -->|"users.feed.sources<br/>users.canView.content"| mq
    posts -->|"auth.checkPermission"| mq
    migrator --> authdb
    migrator --> usersdb
    migrator --> postsdb
```

| Container       | Responsibility                                          | Interfaces           | Data                        |
| --------------- | ------------------------------------------------------- | -------------------- | --------------------------- |
| `web`           | SPA, static files, `/api` proxy                         | HTTP :8080           | none                        |
| `api-gateway`   | single public API entry, validation, auth, aggregation  | HTTP :3001, RabbitMQ | none                        |
| `auth-service`  | tokens, refresh sessions, denylist, RBAC, admin, audit  | RabbitMQ, `auth.*`   | PostgreSQL `auth`           |
| `users-service` | identity, passwords, profiles, privacy, follows         | RabbitMQ, `users.*`  | PostgreSQL `users`          |
| `posts-service` | posts, feed, likes, outbox                              | RabbitMQ, `posts.*`  | PostgreSQL `posts`          |
| `RabbitMQ`      | RPC transport and events                                | AMQP :5672           | queues                      |
| `Redis`         | refresh sessions, denylist, rate limit, RPC idempotency | RESP :6379           | keys with TTL               |
| `PostgreSQL`    | service storage                                         | SQL :5432            | three independent databases |

Shared code lives in `packages/contracts`: queue names, RPC patterns, and message types. It contains no business logic and no data models. `packages/auth` holds framework-agnostic JWT signing and verification shared by auth-service and api-gateway. `packages/rpc` provides `ResilientRpcClient` with a timeout, retry, circuit breaker, deadlines, and Redis-backed idempotency; an unavailable service becomes a `service_unavailable` error. Services import `RpcServerModule.forRoot()` and do not wire interceptors, pipes, or Redis manually.

## 4. Flows

### 4.1 HTTP request

1. The browser calls `http://localhost:8080/api/...`.
2. nginx serves static files or proxies `/api` to `api-gateway:3001`.
3. The gateway validates the request, checks the JWT, and turns it into an RPC call.
4. RabbitMQ delivers the message to the target service queue.
5. The service reads or writes its PostgreSQL and returns a response.
6. The gateway assembles the response and returns JSON.

### 4.2 Readiness check

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as web/nginx
    participant G as api-gateway
    participant Q as RabbitMQ
    participant S as users-service
    participant DB as PostgreSQL

    B->>W: GET /api/health/ready
    W->>G: proxy /health/ready
    G->>Q: users.readiness
    Q->>S: deliver
    S->>DB: SELECT 1
    DB-->>S: ok
    S-->>Q: response
    Q-->>G: response
    G-->>W: 200 + checks
    W-->>B: JSON
```

`GET /health/services` checks auth, users, and posts availability through ping. `GET /health/ready` also checks the database and returns `503` when at least one service is not ready. The check timeout is 3 seconds.

Services also expose probes directly: `GET /health/live` and `GET /health/ready` on ports `3004` (auth), `3002` (users), and `3003` (posts). Liveness does not depend on external resources, readiness checks the service database connection.

### 4.3 Authentication and authorization

```mermaid
sequenceDiagram
    participant B as Browser
    participant G as api-gateway
    participant Q as RabbitMQ
    participant U as users-service
    participant A as auth-service
    participant R as Redis
    participant UDB as PostgreSQL users
    participant ADB as PostgreSQL auth

    B->>G: POST /api/auth/login
    G->>Q: users.login
    Q->>U: deliver
    U->>UDB: find user by email
    U->>U: verify argon2id
    U->>Q: auth.issueSession
    Q->>A: deliver
    A->>ADB: roles and permissions
    A->>R: store refresh (jti, sid)
    A-->>U: access + refresh + permissions
    U-->>G: session
    G-->>B: 200
    B->>G: GET /api/auth/me + Bearer access
    G->>G: verify RS256 and denylist
    G-->>B: 200
```

The access token is signed with the auth-service private key and lives 15 minutes. Claims carry `sub`, `sid`, `jti`, roles, and permissions. The gateway verifies the signature with the public key, then checks the Redis denylist by `jti` and the user-wide revocation marker. Neither the database nor auth-service is involved in a regular request.

The refresh token lives 7 days. `POST /auth/refresh` goes to auth-service: it atomically takes the `jti` from Redis, asks users-service for the current identity through `users.identity.findById`, rebuilds permissions from its own database, and issues a new pair with the same `sid`. Reusing an old refresh token is treated as compromise: every session of that user is revoked.

Sign-up and login go to users-service, which owns email, username, and password_hash. Passwords are hashed with argon2id. After verifying the password, users-service calls `auth.issueSession`; on sign-up auth-service grants the `user` role. If session issuance fails, users-service best-effort deletes the identity and the role.

`POST /auth/logout` and `POST /auth/refresh` are public gateway routes; `POST /auth/change-password` requires an access token and goes to users-service. Other routes pass through the global `JwtAuthGuard`. `PermissionsGuard` checks access through the `@RequirePermissions` decorator. Roles are only permission bundles; the code never compares `role === 'admin'`.

On password change users-service updates the hash and calls `auth.revokeUserSessions`. auth-service deletes refresh sessions and sets the `revoked-after` marker. The gateway rejects access tokens issued before that marker. Internal services can check permissions through `auth.checkPermission`.

Role administration lives in auth-service. The gateway exposes `/admin/roles`, `/admin/permissions`, `/admin/users/:userId/roles`, and `/admin/audit`; every route requires `admin:manage`. Creating, updating, and deleting a role writes a `role_audit` row in the same transaction. The system roles `user` and `admin` cannot be deleted, and the last administrator cannot be removed. Audit uses cursor pagination and filters by `targetType` and `targetId`.

Profiles and follows live in users-service. `GET /users/:username` returns a public profile without email, while `GET /users/me` returns the own profile with email. `PATCH /users/me` changes `display_name`, `bio`, and `birthday`. Search uses `users.search`; follower and following lists use `users.followers.list` and `users.following.list`. Follow and unfollow are idempotent operations that update `follows` and both counters in one transaction. Privacy is a separate setting: `PATCH /users/me/privacy` changes `isPrivate` and field audiences, and the profile returns `relationship`, `canViewPosts`, and `canViewFollowLists`.

`PATCH /users/me/identity` changes email and username after verifying the current password. The gateway receives a new token pair: users-service revokes old sessions through `auth.revokeUserSessions` and issues a new one through `auth.issueSession`. Old access tokens stop working after the revocation marker, and new tokens carry the current email and username.

### 4.4 Posts, feed, and likes

```mermaid
sequenceDiagram
    participant B as Browser
    participant G as api-gateway
    participant Q as RabbitMQ
    participant P as posts-service
    participant U as users-service
    participant DB as PostgreSQL posts

    B->>G: GET /api/feed
    G->>Q: posts.feed
    Q->>P: deliver
    P->>P: check post:read
    P->>Q: users.feed.sources
    Q->>U: deliver
    U-->>P: userIds
    P->>DB: SELECT posts ORDER BY created_at DESC, id DESC
    DB-->>P: page + nextCursor
    P-->>G: PostPage
    G->>Q: users.summaries
    Q->>U: deliver
    U-->>G: authors
    G-->>B: 200 + PostViewPage
```

`posts-service` stores posts and likes. Create, update, and delete check `post:create`, `post:update`, and `post:delete`; only the author may edit or delete a post, otherwise `posts.forbidden`. Reads check `post:read`.

The feed combines the viewer posts and the posts of followed users. The gateway does not know the feed sources: posts-service asks `users.feed.sources`, adds the `viewerId`, and selects posts by `user_id IN (...)`. A private author is a feed source only when the viewer is their friend. A profile timeline comes from `GET /users/:username/posts`; the gateway checks `canViewPosts` first.

Cursor pagination follows `(created_at DESC, id DESC)`. The cursor is the last post id, and the response carries `nextCursor`. A page reads `limit + 1`; the extra row only signals that another page exists.

Like and unlike are idempotent. A repeated like creates no duplicate and does not change the counter: the composite key and `skipDuplicates` absorb a repeat. `likeCount` in the response is counted from the `likes` table, while the denormalized `posts.like_count` updates through the outbox and may lag.

### 4.5 Profile privacy

Privacy is per user: `isPrivate` and four audiences — `displayNameVisibility`, `bioVisibility`, `birthdayVisibility`, `followListsVisibility`. Values are `everyone`, `friends`, `nobody`. `PATCH /users/me/privacy` changes the settings, and the owner reads them in `GET /users/me`.

`friends` means a mutual follow: the viewer follows the author and the author follows the viewer. Follow stays immediate, with no requests. The `relationship` field is `self`, `friend`, `follower`, `following`, or `none`.

Rules:

- `isPrivate` hides posts and profile fields from everyone except the owner and friends;
- a field audience further restricts `display_name`, `bio`, and `birthday`;
- `followListsVisibility` hides the follow lists and both counters;
- hidden fields come back as `null`, and hidden lists return `profile.hidden`.

The gateway returns `canViewPosts` and `canViewFollowLists` so the client does not repeat the rules. users-service counts followers and follows, and posts-service checks post access through `users.canView.content`. Username aliases are not kept: changing a username releases the old name, and identity is the `id`.

### 4.6 Asynchronous events and the outbox

```mermaid
sequenceDiagram
    participant P as posts-service
    participant DB as PostgreSQL posts
    participant R as outbox relay
    participant Q as RabbitMQ
    participant C as consumer

    P->>DB: BEGIN
    P->>DB: INSERT / DELETE likes
    P->>DB: INSERT outbox_events
    P->>DB: COMMIT
    R->>DB: SELECT ... WHERE published_at IS NULL
    R->>Q: emit post.liked / post.unliked
    R->>DB: UPDATE outbox_events SET published_at
    Q->>C: deliver
    C->>DB: INSERT processed_events (dedup)
    C->>DB: UPDATE posts SET like_count = like_count ± 1
```

A like writes `likes` and `outbox_events` in one transaction. A separate relay picks unpublished events in batches every `OUTBOX_POLL_INTERVAL_MS`, publishes them to the `posts-service` queue, and sets `published_at`. Errors accumulate in `attempts` and `last_error`; after `OUTBOX_MAX_ATTEMPTS` the event is marked published and stops blocking the queue.

The consumer reads `post.liked` and `post.unliked`, validates the payload with `postLikeEventSchema`, and inserts `event_id` into `processed_events` with `skipDuplicates`. Redelivery does not change the counter. `like_count` is a denormalized field: it converges with `likes` eventually, and `posts.reconcileLikeCounts` repairs a drift.

### 4.7 RPC: deadlines, retries, and idempotency

`ResilientRpcClient` sends the payload in an envelope with `meta: { requestId, deadlineAt, attempt }`. `RpcServerModule` in every RPC service registers `RpcServerInterceptor`, `RpcEnvelopePipe`, and `RmqAckInterceptor` globally: the pipe extracts the original payload, so controllers stay unaware of the envelope, while raw messages without it still work.

On HTTP entry, the gateway sets a deadline through `RpcClientModule` (10 seconds by default). The client inherits it through `AsyncLocalStorage`, caps every attempt by the remaining time, and skips a retry when its delay would not fit the budget. Retry delay grows exponentially with equal jitter; retries are capped on the client and per `send` call. An expired deadline yields `deadline_exceeded` and HTTP `504`.

One logical `send` generates one `requestId` shared by all retries. The server interceptor atomically takes `rpc:idempotency:{pattern}:{requestId}` in Redis. A repeat after completion receives the saved result without invoking the handler; an in-flight duplicate receives `request_in_progress`; a handler failure releases the key. If Redis is unavailable, a mutating request is not executed and returns `service_unavailable`. A completed key lives for a day, an in-flight key for a minute. Adding an RPC service only needs `RpcServerModule.forRoot()` and `REDIS_URL`; a new gateway needs `RpcClientModule.forRoot()`.

## 5. Data ownership

- Each service has its own database and its own Prisma schema.
- There are no cross-service JOINs and no foreign keys between databases.
- Identifiers are UUIDv7, generated by the application.
- `posts` stores `user_id` as a UUID without an FK. Referential integrity is the application's responsibility.
- `auth.role_audit` records who changed roles and assignments and what changed; the row is written in the same transaction as the change.
- `posts.outbox_events` and `posts.processed_events` provide reliable publication and event deduplication.
- `users` stores the privacy settings. The application computes field visibility; SQL does not know about the viewer.
- Search uses `pg_trgm` and GIN indexes on `username_lower` and `display_name`.
- Denormalized counters are recalculated from the source of truth.
- Shared data travels through RPC or events, never through a shared table.
- Refresh sessions and the access-token denylist live in Redis, not in PostgreSQL. They are short-lived, keyed by token id, and expire on their own.

## 6. Deployment

Today:

- Docker Compose from `compose.yaml` and `deploy/compose/*`;
- `frontend` and `backend` networks, with `backend` declared `internal`;
- migrations run as separate job containers before services start;
- images are built from `Dockerfile.nest` and `Dockerfile.vite`.

Target state:

- k3s or kind/k3d locally;
- an umbrella Helm chart for our services and third-party components;
- Kustomize `base` and `overlays/dev|prod` for environment differences;
- ArgoCD syncs the overlays and installs third-party charts as separate Applications;
- secrets through External Secrets, never in values;
- migrations as a Job with an ArgoCD PreSync hook.

See [ADR 0006](adr/0006-helm-kustomize-gitops.md) and [monorepo.md](monorepo.md) for details.

## 7. Reliability and observability

Already in place:

- graceful shutdown in Nest services;
- structured JSON logs (pino) in every Nest service;
- health and readiness over RabbitMQ plus HTTP probes `GET /health/live`, `GET /health/ready` in users/posts;
- durable queues and manual acknowledgements (`noAck: false`);
- `RpcServerModule` from `packages/rpc` centrally wires ack/nack, envelope unwrapping, deadline propagation, and idempotency;
- prefetch limit (`prefetchCount: 10`);
- timeouts, deadlines, backoff with jitter, retry limits, and a circuit breaker in `packages/rpc`; an unavailable service becomes `service_unavailable`;
- RPC idempotency keys in Redis: a completed repeat receives the saved response;
- an outbox relay and event deduplication in posts-service;
- counter reconciliation for follows and likes on admin request;
- PostgreSQL and RabbitMQ healthchecks in Compose.

Planned:

- OpenTelemetry: traces, metrics, logs, with a Collector as the gateway;
- SLOs and alerts with `runbook_url`.

## 8. Security

- Only web is exposed; `backend` is an internal network.
- Secrets come from env and are not stored in Git.
- Own JWT is implemented: short-lived access, rotating refresh.
- JWT uses RS256. Only auth-service holds the private key; other services verify with the public key.
- Passwords use argon2id with parameters picked for interactive login.
- Permissions and roles travel in claims. Roles are assembled from database permissions, and the code checks permissions.
- The admin API requires `admin:manage`. System roles are protected from deletion, the last administrator cannot be removed, and every change goes to `role_audit`.
- The gateway owns CORS, Redis rate limiting, and a unified error format. The default limit is 100 requests per minute, auth has its own limit, and exceeding it returns `429 too_many_requests`.
- The OpenAPI document is built from zod schemas. The gateway serves `/docs` (external `/api/docs`); JSON is `/docs-json` (`/api/docs-json`).
- Redis stores refresh sessions, the denylist, and rate-limit counters. Keys have a TTL; a Redis restart drops active sessions, an accepted trade-off for a learning project.
- In Kubernetes: default-deny NetworkPolicy, PodSecurity restricted, minimal RBAC.

## 9. Trade-offs

- RPC over RabbitMQ is simpler to operate than HTTP calls but gives weak error typing and demands contract discipline.
- A single gateway is a simple entry point and a single point of failure. That is acceptable for now: few services, learning load.
- A database per service complicates reporting and consistency but enforces boundaries and prepares for independent scaling.
- A monorepo speeds up contract changes but will require package ownership discipline over time.
- Follow is immediate, so a private account still gains followers without confirmation. Content is hidden, but there are no requests or manual approval.
- `like_count` updates asynchronously and may lag behind `likes`. That is the price of avoiding a dual write and staying resilient to a RabbitMQ outage.
- Usernames are not aliased: after a change the old link breaks. In exchange, identity is the `id`, and the old name is released for others.
- Compose stays the main local scenario while Kubernetes is the target. The gap between them must be controlled.

## 10. Related documents

- [ADR](adr/README.md)
- [Monorepo layout](monorepo.md)
- [Databases](database.md)
- [Testing](testing.md)
- [Roadmap](../../TODO.md)
