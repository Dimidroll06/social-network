# 0009. Extract auth-service from users-service

**Language:** English · [Русский](../../ru/adr/0009-extract-auth-service.md)

- **Status:** accepted
- **Date:** 2026-12-07
- **Context:** [Architecture](../architecture.md), [ADR 0007](0007-own-jwt-auth.md), [ADR 0005](0005-api-gateway-single-entry.md)

## Context and problem

After M1, sign-up, login, RBAC, refresh sessions, and JWT signing all lived in users-service. Every permission check or token issuance loaded the same process that handled profiles. A second token consumer already exists — api-gateway — and posts-service plus background workers will need permissions next.

Mixing the workloads prevents scaling them independently. Token validation happens on every request and grows with traffic. Profiles and subscriptions grow with the user base and do not need the same scaling model.

## Considered options

1. Keep auth in users-service. Fewer services, but tokens and profiles share a process, database, and limits. A second consumer has to call the user service.
2. A full auth service with passwords and identity. The classic model, but it moves email, username, and password_hash or duplicates data across databases.
3. A separate auth-service for tokens, sessions, and RBAC only. Passwords and identity stay in users-service. auth-service becomes the internal authority for permissions.

## Decision

The third option was chosen.

users-service keeps ownership of email, username, profile, and password_hash. Sign-up, login, and password change run there: the service verifies the argon2id hash and only then asks auth-service to issue a session.

auth-service owns:

- the `roles`, `permissions`, `role_permissions`, and `user_roles` tables;
- the RS256 private key and access/refresh token issuance;
- refresh sessions and the denylist in Redis;
- `issueSession`, `refresh`, `logout`, `revokeUserSessions`, `assignRole`, `removeUser`, and `checkPermission`.

RPC contracts live in `packages/contracts`:

- `auth.*` calls auth-service;
- `users.register`, `users.login`, `users.changePassword`, and `users.identity.findById` call users-service.

Gateway routes follow operation ownership: `register`, `login`, and `change-password` go to users-service; `refresh` and `logout` go to auth-service. Access token validation stays local to the gateway using the public key and the denylist. That is cheaper than an RPC on every request.

Sign-up is distributed: users-service creates the identity and calls `auth.issueSession` with the default `user` role. If auth-service cannot issue a session, users-service best-effort deletes the identity and the role. There is no cross-database transaction.

## Consequences

Easier: auth load scales separately from profiles. The private key stays in one service while token consumers keep validating signatures locally. RBAC changes ship without redeploying users-service.

Harder: two databases instead of one, sign-up is not transactional, and refresh depends on users-service availability. Login adds an RPC hop. Passwords remain in the users-service database; this is a deliberate trade-off for a simple identity model.

No data migration is written: the project is pre-production and local volumes are recreated. A production setup would need a one-off import of password_hash and user_roles.

## Links

- [Architecture](../architecture.md)
- [Databases](../database.md)
- [Monorepo layout](../monorepo.md)
- [ADR 0007](0007-own-jwt-auth.md)
