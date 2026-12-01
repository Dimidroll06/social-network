# 0004. Shared contracts package

**Language:** English · [Русский](../../ru/adr/0004-shared-contracts-package.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Monorepo layout](../monorepo.md), [ADR 0002](0002-rabbitmq-rpc.md)

## Context and problem

The gateway and services exchange RabbitMQ messages. Queue names, patterns, and request/response shapes must match on both ends. Duplicating strings and types leads to drift that only shows up at runtime.

## Considered options

1. Duplicate types in each service. No dependency, but a contract change is easily forgotten on one end.
2. OpenAPI or protobuf with code generation. Strict contracts, but an extra build step and tooling for the current scope.
3. A shared TypeScript package. A single source of truth, a regular import, type checking in the monorepo.

## Decision

The `@social-network/contracts` package: `QUEUES`, `users.*` and `posts.*` RPC patterns, request and response interfaces. Services import only this package and never each other's code. A contract change is a package change plus both ends in one MR. The package contains no business models or logic.

## Consequences

Easier: one place for queues and patterns, `tsc` catches drift, contract changes are atomic.

Harder: the package becomes a shared change point and must build first. Types do not protect against incompatible runtime changes during a rolling deploy. Contract evolution requires field versioning and backward compatibility.

## Links

- [packages/contracts](../../../packages/contracts)
