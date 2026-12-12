# 0013. RBAC administration and audit

**Language:** English · [Русский](../../ru/adr/0013-rbac-administration.md)

- **Status:** accepted
- **Date:** 2026-12-12
- **Context:** [Architecture](../architecture.md), [Database](../database.md), [ADR 0009](0009-extract-auth-service.md)

## Context and problem

Roles, permissions, and assignments already live in auth-service, but only a seed can change them. The project needs an API for roles and assignments, a change log, and protection from dangerous edits: deleting a system role or removing the last administrator.

## Considered options

1. Edit roles directly in the database. Fast, but bypasses permissions, audit, and guard rails.
2. A separate admin-service. An unnecessary boundary: auth-service already owns RBAC.
3. A role management API in auth-service, with routes in the gateway. One ownership boundary, a transaction next to the data, and audit in the same database.

For audit there are two options: write to logs or to a table. Logs are hard to filter by object and show in the UI; a table gives history and pagination.

## Decision

RBAC management lives in auth-service.

- Gateway routes: `GET/POST /admin/roles`, `PATCH/DELETE /admin/roles/:roleId`, `GET /admin/permissions`, `GET/PUT /admin/users/:userId/roles`, and `GET /admin/audit`. All require `admin:manage`.
- The system roles `user` and `admin` cannot be deleted. The last administrator cannot be removed: the check runs in the same transaction as the role replacement.
- Role and assignment changes go to `role_audit`: `actor_id`, `action`, `target_type`, `target_id`, `before`, `after`. The row is written in the same transaction as the change.
- Audit exposes cursor pagination and `targetType` and `targetId` filters.
- The gateway maps errors: `auth.system_role` and `auth.last_admin` become `409`, `auth.role_not_found` becomes `404`.

## Consequences

Simpler: RBAC changes through an API, every change leaves a trace, and dangerous edits are blocked at the data layer.

Harder: the audit grows and needs retention and cleanup. Consistency between a role and its audit row holds only inside auth-service. The gateway does not cache permissions, so changes apply on the next refresh.

## Links

- [Architecture](../architecture.md)
- [Database](../database.md)
- [ADR 0009](0009-extract-auth-service.md)
- [Testing](../testing.md)
