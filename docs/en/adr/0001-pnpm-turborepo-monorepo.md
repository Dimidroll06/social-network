# 0001. Monorepo with pnpm workspaces and Turborepo

**Language:** English · [Русский](../../ru/adr/0001-pnpm-turborepo-monorepo.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Monorepo layout](../monorepo.md), [ADR 0004](0004-shared-contracts-package.md)

## Context and problem

The project has four applications and one shared contracts package. Contracts change most often together with both ends: api-gateway and a service. We need atomic changes, consistent dependency versions, and one run of lint, types, and build. There is a single developer, so repository overhead must stay low.

## Considered options

1. Polyrepo with separate repositories. Clean boundaries, but a contract change requires synchronized MRs across repositories. Too much work for one developer.
2. A monorepo with npm or yarn workspaces. It works, but pnpm provides strict `node_modules`, the workspace protocol, and faster installs.
3. A monorepo with Nx. A powerful task graph and generators, but heavy configuration and extra abstractions for four applications.

## Decision

A monorepo with pnpm workspaces and Turborepo. Applications live in `apps/*`, shared code in `packages/*`. Turborepo describes the `build`, `check-types`, `lint`, and `dev` task graph and caches results. Docker builds use `turbo prune` so an image contains only the target service and its dependencies.

## Consequences

Easier: atomic contract changes, a single lockfile, consistent TypeScript and linter versions, build caching, reproducible Docker images via prune.

Harder: the repository grows and will require package ownership discipline. Turborepo adds configuration and demands correct `dependsOn` and `outputs`. A misconfigured cache can hide problems.

## Links

- [pnpm workspaces](https://pnpm.io/workspaces)
- [Turborepo](https://turborepo.dev/)
