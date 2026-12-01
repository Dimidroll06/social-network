# 0007. Own JWT with rotating refresh tokens

**Language:** English · [Русский](../../ru/adr/0007-own-jwt-auth.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Architecture](../architecture.md), [ADR 0005](0005-api-gateway-single-entry.md)

## Context and problem

We need authentication for the web client and API protection. Users and passwords belong to users-service, while token validation is needed at the api-gateway entry. An external identity provider complicates local setup and does not provide the intended learning experience.

## Considered options

1. Keycloak or another OIDC provider. Ready standards, but heavy infrastructure and an extra service for one application.
2. Server-side sessions in Redis. Easy revocation, but state on every request and scaling issues.
3. Own JWT. A short access token is validated without a database call; refresh is stored and rotated.

## Decision

users-service handles sign-up, login, and token issuance. Passwords are hashed with argon2id. The access token lives 15 minutes, the refresh token 7 days and rotates on every use. Refresh tokens and the denylist live in Redis, with invalidation on logout and password change. api-gateway verifies the access token signature and expiry, and roles `user` and `admin` travel in claims. Signing secrets come from env and never enter Git.

## Consequences

Easier: no external IdP, the access token is validated locally, full control over claims and the error format.

Harder: security is entirely on us. We need rotation, a denylist, replay protection, careful secret storage, and tests for token expiry and revocation. Redis becomes a required auth dependency. A compromised signing key forces rotation of all sessions.

## Links

- [RFC 7519: JWT](https://datatracker.ietf.org/doc/html/rfc7519)
- [OWASP: JSON Web Token Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- [Todo M1](../../../TODO.md)
