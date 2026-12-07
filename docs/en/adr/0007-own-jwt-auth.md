# 0007. Own JWT with rotating refresh tokens

**Language:** English · [Русский](../../ru/adr/0007-own-jwt-auth.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Update:** token, session, and RBAC ownership moved to auth-service, see [ADR 0009](0009-extract-auth-service.md).
- **Context:** [Architecture](../architecture.md), [ADR 0005](0005-api-gateway-single-entry.md)

## Context and problem

We need authentication for the web client and API protection. Users and passwords belong to users-service, while token validation is needed at the api-gateway entry. An external identity provider complicates local setup and does not provide the intended learning experience.

## Considered options

1. Keycloak or another OIDC provider. Ready standards, but heavy infrastructure and an extra service for one application.
2. Server-side sessions in Redis. Easy revocation, but state on every request and scaling issues.
3. Own JWT. A short access token is validated without a database call; refresh is stored and rotated.

## Decision

users-service handles sign-up, login, and token issuance. Passwords are hashed with argon2id. The access token lives 15 minutes, the refresh token 7 days and rotates on every use. Refresh tokens and the denylist live in Redis, with invalidation on logout and password change.

Tokens are signed with RS256. Only users-service holds the private key; api-gateway and future services verify the signature with the public key. That lets new token consumers appear without sharing a secret and leaves room to extract auth into a separate service.

Claims carry roles and permissions. Roles are bundles of permissions from the `roles`, `permissions`, `role_permissions`, and `user_roles` tables. The gateway checks permissions through `@RequirePermissions`, never by comparing a role code. Signing keys come from env and never enter Git.

Signing and verification live in `@social-network/auth`, so services do not duplicate the code or depend on Nest.

## Consequences

Easier: no external IdP, the access token is validated locally, full control over claims and the error format.

Harder: security is entirely on us. We need rotation, a denylist, replay protection, careful secret storage, and tests for token expiry and revocation. Redis becomes a required auth dependency. A compromised signing key forces rotation of all sessions.

RS256 keys are longer than a symmetric secret and require careful rotation. In exchange the public key can be shared with every service while the private key stays in one place.

## Links

- [RFC 7519: JWT](https://datatracker.ietf.org/doc/html/rfc7519)
- [OWASP: JSON Web Token Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [Todo M1](../../../TODO.md)
