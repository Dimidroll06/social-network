# 0003. Prisma and a dedicated PostgreSQL per service

**Language:** English · [Русский](../../ru/adr/0003-prisma-per-service.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Databases](../database.md), [ADR 0004](0004-shared-contracts-package.md)

## Context and problem

users-service and posts-service store different domains. We need to fix data ownership boundaries and choose an ORM that provides migrations, type-safe queries, and PostgreSQL support. The project is educational: transparency and minimal magic matter.

## Considered options

1. One shared database. Simple JOINs and transactions, but boundaries blur and a schema change in one service breaks another.
2. A database per service with TypeORM. Familiar in NestJS, but weaker migrations and typing.
3. A database per service with Drizzle. A good SQL-first approach, but fewer ready-made tools for migrations and client generation.
4. A database per service with Prisma. Schema as the source of truth, migrations, a typed client, and a clear DX.

## Decision

Each service has its own PostgreSQL database, its own Prisma schema, and its own migrations. There are no cross-service JOINs or foreign keys between databases. Identifiers are UUIDv7. `posts` stores `user_id` as a UUID without an FK. Migrations are created with `prisma migrate dev` and applied with `prisma migrate deploy` in a separate job container or an ArgoCD PreSync Job.

## Consequences

Easier: domain boundaries are explicit, a service schema changes independently, migrations are reproducible, the client is typed.

Harder: there are no cross-service transactions or cascades; consistency is achieved through RPC and events. Denormalized data must be recalculated. Prisma generates a client into `src/generated`, which must not be linted or formatted as regular code.

## Links

- [Prisma](https://www.prisma.io/docs)
- [ADR 0002](0002-rabbitmq-rpc.md)
