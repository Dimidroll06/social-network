# Testing

**Language:** English · [Русский](../ru/testing.md)

## Levels

The project has two test levels.

Unit tests live next to the code in `src/**/*.spec.ts`. They cover controllers, health indicators, and environment schemas without a database or RabbitMQ. External dependencies are replaced with stubs.

Contract tests live in `packages/contracts/src/**/*.spec.ts`. The package contains zod schemas for requests and responses. The schemas are the runtime source of truth, and the TypeScript types are inferred from them. The tests pin queue and pattern names, check that `authContract`, `usersContract`, and `postsContract` cover every pattern, accept valid service responses, and reject invalid ones.

Service controllers parse their own responses with the same schemas in unit tests. If the response shape drifts from the contract, the test fails.

Auth is tested on three levels:

- `packages/auth` — RS256 signing and verification, a foreign key, an expired token, a wrong `type`, issuer and audience, and mapping claims to `AuthPrincipal`.
- `auth-service` — session issuance with role assignment, refresh rotation with an identity lookup in users-service, refresh reuse, logout, session revocation, permission checks, env schemas.
- `users-service` — registration and login, argon2id, compensation when auth-service fails, password change, identity RPC, profile reads and updates, follows and counters, cursor pagination, search, email/username changes with session reissue, env schemas.
- `api-gateway` — `JwtAuthGuard`, `PermissionsGuard` in `all` and `any` modes, the Redis denylist, auth and users operations routed to their services, the users controller, RPC error mapping, and the unified error format.

These tests do not start Redis or RabbitMQ: dependencies are stubbed and keys are generated in memory.

## Commands

```bash
pnpm test                  # unit and contracts in every package
pnpm --filter auth-service test
pnpm --filter users-service test
pnpm --filter api-gateway test
pnpm --filter @social-network/auth test
pnpm --filter @social-network/contracts test
make test                  # the same through the Makefile
make test FORCE=--force    # without the Turbo cache
```

`pnpm test` replays results from the Turbo cache when the inputs have not changed. `make test` uses the cache too by default. For an honest run add `FORCE=--force`: the Makefile removes `.turbo/cache` before starting. To clear the cache on its own, run `make cache-clean`.

Turborepo builds the contract dependencies and generates the Prisma client before running tests. Running `pnpm build` or `pnpm db:generate` separately is not needed.

## CI

The `.github/workflows/tests.yml` workflow runs `make test FORCE=--force` on every pull request and push to `main`. The flag is mandatory: CI must not replay cached results. The `all-tests` job aggregates the result and serves as the required check.

In GitHub: Settings → Branches → the rule for `main` → Require status checks to pass → select `Tests / All tests`. The check appears in the list after the first workflow run.

## Deferred

E2E with Testcontainers is out of the current scope. It arrives in M1 with the registration → post → like → feed scenario. Until then, tests do not need Docker.
