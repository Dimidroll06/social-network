# Architecture Decision Records

**Language:** English · [Русский](../../ru/adr/README.md)

ADRs record significant architectural decisions and their consequences. The format is [MADR 4.0](https://adr.github.io/madr/), trimmed to the sections we need.

## Rules

- One ADR, one decision. Do not mix topics.
- Numbers are sequential and never reused.
- An accepted ADR is not rewritten. Changes go into a new ADR, and the old one gets the status `superseded by NNNN`.
- Statuses: `proposed`, `accepted`, `deprecated`, `superseded by NNNN`.
- The context and trade-offs matter, not a retelling of the code.

## Index

| ADR                                      | Decision                                       | Status   |
| ---------------------------------------- | ---------------------------------------------- | -------- |
| [0001](0001-pnpm-turborepo-monorepo.md)  | Monorepo with pnpm workspaces and Turborepo    | accepted |
| [0002](0002-rabbitmq-rpc.md)             | Inter-service RPC over RabbitMQ                | accepted |
| [0003](0003-prisma-per-service.md)       | Prisma and a dedicated PostgreSQL per service  | accepted |
| [0004](0004-shared-contracts-package.md) | Shared contracts package                       | accepted |
| [0005](0005-api-gateway-single-entry.md) | api-gateway as the single external entry point | accepted |
| [0006](0006-helm-kustomize-gitops.md)    | Helm, Kustomize, and ArgoCD for deployment     | accepted |
| [0007](0007-own-jwt-auth.md)             | Own JWT with rotating refresh tokens           | accepted |
| [0008](0008-testing-strategy.md)         | Unit, contracts, and deferred e2e              | accepted |
| [0009](0009-extract-auth-service.md)     | Extract auth-service from users-service        | accepted |
| [0010](0010-profiles-and-follows.md)     | Profiles, follows, and identity changes        | accepted |
| [0011](0011-posts-feed-and-outbox.md)    | Posts, feed, and the transactional outbox      | accepted |
| [0012](0012-profile-privacy.md)          | Profile privacy and field visibility           | accepted |
| [0013](0013-rbac-administration.md)      | RBAC administration and audit                  | accepted |
| [0014](0014-rpc-resilience.md)           | RPC resilience                                 | accepted |

## Template

Start a new ADR from [template.md](template.md). Copy the file, fill in the sections, and add a row to the index.
