# Monorepo structure

**Language:** English · [Русский](../ru/monorepo.md)

pnpm workspaces with Turborepo. Applications live in `apps/`, shared code in `packages/`. Infrastructure and documentation are kept separately.

```text
social-network/
├── apps/
│   ├── web/                  React + Vite, static files served by nginx
│   ├── api-gateway/          HTTP entry point, RPC client for services
│   ├── auth-service/         tokens, refresh sessions, RBAC (RPC)
│   ├── users-service/        identity, passwords, profiles (RPC)
│   └── posts-service/        posts and likes (RPC)
├── packages/
│   ├── auth/                 RS256 JWT, shared Redis keys
│   ├── contracts/            queues, RPC patterns, shared types
│   └── rpc/                  RPC timeouts, retries and circuit breaker
├── deploy/
│   ├── compose/              infra, backend, frontend, networks
│   └── nginx/                nginx config for web
├── infra/                    (planned) Kubernetes and GitOps
│   ├── helm/social-network/  umbrella chart: templates and service values
│   ├── kustomize/base/       helmCharts and shared resources
│   ├── kustomize/overlays/   dev and prod
│   └── argocd/               app-of-apps, ApplicationSet
├── docs/                     architecture, database, ADRs, runbooks
├── compose.yaml              include for deploy/compose/*
├── Dockerfile.nest           shared image for Nest services
├── Dockerfile.vite           web image
├── turbo.json                task graph and cache
├── pnpm-workspace.yaml       workspace package list
└── TODO.md                   roadmap
```

## Applications

### web

- Stack: React 19, Vite, TypeScript, react-router, ESLint.
- Served by nginx. SPA fallback to `index.html`, assets cached for a year.
- API requests go to the relative `/api` path, nginx proxies them to api-gateway.
- Container port: `8080`. Published through `WEB_PORT`, default `8080`.

### api-gateway

- Stack: NestJS, HTTP plus RabbitMQ transport, Redis.
- The only service exposed to the outside. Validation, auth, rate limiting, CORS, response aggregation.
- Verifies access tokens with the public key and the Redis denylist.
- Rate limiting is stored in Redis. OpenAPI and Swagger UI are served at `/docs`, externally `/api/docs`.
- Aggregates posts with authors from users-service and serves the admin routes.
- Health: `GET /health/services`, `GET /health/ready`.
- Port: `3001`. Queue: `api-gateway`.

### auth-service

- Stack: NestJS, Prisma, PostgreSQL `auth`, Redis.
- Owns token issuance and validation, refresh sessions, the denylist, and RBAC.
- Queue: `auth-service`. RPC patterns: `auth.issueSession`, `auth.refresh`, `auth.logout`, `auth.revokeUserSessions`, `auth.assignRole`, `auth.removeUser`, `auth.checkPermission`, `auth.roles.list`, `auth.roles.create`, `auth.roles.update`, `auth.roles.delete`, `auth.permissions.list`, `auth.userRoles.get`, `auth.userRoles.set`, `auth.audit.list`, `auth.ping`, `auth.readiness`.
- HTTP health: `GET /health/live`, `GET /health/ready`. Port: `3004`.
- Owns the RBAC database with roles, permissions and the `role_audit` log. The only holder of the signing private key. Stores no passwords and no email.
- On refresh it asks users-service for identity through `users.identity.findById`.

### users-service

- Stack: NestJS, Prisma, PostgreSQL `users`.
- Owns identity, passwords, profiles, privacy, and follows. Sign-up, login, password and identity changes run here.
- Queue: `users-service`. RPC patterns: `users.register`, `users.login`, `users.changePassword`, `users.identity.findById`, `users.identity.change`, `users.profile.get`, `users.profile.me`, `users.profile.update`, `users.privacy.update`, `users.follow`, `users.unfollow`, `users.followers.list`, `users.following.list`, `users.search`, `users.summaries`, `users.feed.sources`, `users.canView.content`, `users.maintenance.reconcileCounters`, `users.ping`, `users.readiness`.
- HTTP health: `GET /health/live`, `GET /health/ready`. Port: `3002`.
- Owns its database and never reads other services' tables. It has no private key and no Redis; auth-service issues the session.

### posts-service

- Stack: NestJS, Prisma, PostgreSQL `posts`.
- Owns posts, likes, and the feed.
- Queue: `posts-service`. RPC patterns: `posts.create`, `posts.get`, `posts.update`, `posts.delete`, `posts.feed`, `posts.user.list`, `posts.like`, `posts.unlike`, `posts.reconcileLikeCounts`, `posts.ping`, `posts.readiness`.
- Likes are written to the outbox; a consumer updates the counter through `processed_events`.
- HTTP health: `GET /health/live`, `GET /health/ready`. Port: `3003`.
- Owns its database. User references are stored as UUIDs without foreign keys.

## Shared package

`@social-network/contracts` is the single source of truth for inter-service communication.

- `common.ts`: `QUEUES`, `SERVICE_NAMES`, ping/readiness types, `RpcMessage`.
- `auth.ts`: roles, permissions, claims, `AuthPrincipal`/`AuthContext`, error codes, `RpcResult`.
- `auth-rpc.ts`: `AUTH_SERVICE`, `AuthPatterns`, `AuthMessages`, `authContract`, RBAC administration and audit.
- `profiles.ts`: profiles, privacy, `Audience`, `users.summaries`, `users.feed.sources`, `users.canView.content`.
- `users.ts`: `USERS_SERVICE`, `UsersPatterns`, `UsersMessages`, `usersContract`.
- `posts.ts`: `POSTS_SERVICE`, `PostsPatterns`, `PostsMessages`, `postsContract`, like events.

`@social-network/auth` holds framework-agnostic RS256 signing and verification, `AuthTokenError`, and Redis key builders. It knows nothing about Nest or Prisma.

`@social-network/rpc` is the shared RabbitMQ RPC client. It adds a timeout, retries on transport errors, a circuit breaker and a single `RpcUnavailableError`. It is used by the gateway, auth-service, users-service and posts-service.

Rule: change a contract, change the package and both ends. Services do not import each other's code.

## Kubernetes: Helm + Kustomize

The split is simple: Helm templates resources, Kustomize describes environments.

- `infra/helm/social-network` — umbrella chart for the applications. Shared Deployment, Service, Ingress, HPA, PDB, and ServiceMonitor templates plus per-service values.
- `infra/kustomize/base` — inflates the umbrella chart through `helmCharts` and adds shared resources.
- `infra/kustomize/overlays/dev` — MinIO in the cluster, one replica, local hosts.
- `infra/kustomize/overlays/prod` — external S3, replicas, resources, different image tags.
- `infra/argocd` — app-of-apps and ApplicationSet pointing at the overlays.

Rule: Helm values contain shared defaults only. Anything that differs between environments is set by kustomize patches: replicas, resources, ingress hosts, image tags, S3 endpoint.

Third-party components (ingress-nginx, cert-manager, CloudNativePG, RabbitMQ, kube-prometheus-stack, Loki, Tempo, ArgoCD) are installed from Helm charts through separate ArgoCD Applications.

ArgoCD builds the overlays with `kustomize.buildOptions: --enable-helm`. Database migrations run as a separate Job with an ArgoCD PreSync hook. Helm hooks are not used.

Local check:

```bash
kustomize build --enable-helm infra/kustomize/overlays/dev
kubectl apply -k infra/kustomize/overlays/dev
```

## Boundaries

- The browser talks only to web and api-gateway.
- api-gateway is the only component that knows both HTTP and RPC.
- auth-service, users-service, and posts-service expose no HTTP to the outside. RabbitMQ is the main interface; the HTTP port exists only for health probes.
- Each service owns its database. No cross-service JOINs or foreign keys.
- Shared types live in `packages/contracts`, shared business models do not.

## Commands

The Makefile is the main entry point, `make help` lists targets.

```bash
make up               # build and start the stack in Docker
make down             # stop and remove containers
make logs             # logs, SERVICE=web for a single service
make shell SERVICE=api-gateway
make health           # /api/health/ready
make check            # lint + check-types + format:check
make ci               # make check + make build, as in CI
make test             # unit tests and contract checks
make test FORCE=--force  # the same without the Turbo cache
make migrate          # prisma migrate deploy in containers
```

Local development:

```bash
make dev              # infrastructure in Docker + pnpm dev
```

`make dev` uses `deploy/compose/dev.yaml`: it publishes Postgres on 5433/5434/5435 and RabbitMQ on 5672, and writes `apps/*/.env` with separate `DATABASE_URL` values. A plain `docker compose up` does not include this file.

The same commands without the Makefile:

```bash
pnpm install          # dependencies
pnpm dev              # turbo run dev
pnpm build            # build all packages
pnpm check-types      # tsc --noEmit
pnpm lint             # oxlint and eslint with --deny-warnings
pnpm format:check     # prettier --check
pnpm check            # lint + check-types + format:check
```

After startup, web is available at `http://localhost:8080`, API through `http://localhost:8080/api`.

## Docker images

`Dockerfile.nest` builds any Nest service with `--build-arg SERVICE_NAME=<name>`:

1. `pruner` — `turbo prune` keeps only the target service and its dependencies.
2. `installer` — installs dependencies from the trimmed lockfile and builds.
3. `production` — `pnpm prune --prod`.
4. `migrator` — target for `prisma migrate deploy`.
5. `runner` — final image, non-root user, only `dist` and production dependencies.

`Dockerfile.vite` builds web and places static files into `nginx-unprivileged`.
