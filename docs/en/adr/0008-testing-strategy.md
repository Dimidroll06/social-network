# 0008. Testing strategy

**Language:** English · [Русский](../../ru/adr/0008-testing-strategy.md)

- **Status:** accepted
- **Date:** 2026-12-03
- **Context:** [Monorepo layout](../monorepo.md), [ADR 0004](0004-shared-contracts-package.md)

## Context and problem

Services exchange RabbitMQ messages, and the contracts are described only by TypeScript types. Types catch drift at build time but do not validate the response shape at runtime. We need a minimal set of tests that gives confidence without heavy infrastructure on every commit.

## Considered options

1. Unit tests with mocks only. Fast, but does not check contracts between services.
2. Unit tests, contract checks, and Testcontainers e2e right away. Maximum coverage, but e2e needs Docker and complicates CI before a product scenario exists.
3. Unit tests and contract checks now, Testcontainers e2e later. Validates message shapes and logic without slowing down the current stage.

## Decision

Keep unit tests in the services and contract tests in `packages/contracts`. Contracts are described by zod schemas, and the types are inferred from them. Controllers parse their responses with the same schemas in tests.

Testcontainers e2e moves to M1, when the registration → post → like → feed scenario exists. Until then, CI runs only unit and contract tests and does not require Docker.

The required GitHub check is the aggregate job `Tests / All tests` from `.github/workflows/tests.yml`.

## Consequences

Easier: tests are fast, need no containers, and validate contracts at runtime. A schema change breaks the test on both ends.

Harder: no check against real RabbitMQ and PostgreSQL. Transport, migration, and serialization errors will only show up in e2e, which comes later. Schemas become a shared change point and require backward compatibility during a rolling deploy.

## Links

- [Testing](../testing.md)
- [packages/contracts](../../../packages/contracts)
