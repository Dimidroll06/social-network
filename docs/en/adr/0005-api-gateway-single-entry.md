# 0005. api-gateway as the single external entry point

**Language:** English · [Русский](../../ru/adr/0005-api-gateway-single-entry.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Architecture](../architecture.md), [ADR 0002](0002-rabbitmq-rpc.md)

## Context and problem

The browser needs one API. Internal services must not be reachable from outside and must not each deal with CORS, TLS, and rate limiting. At the same time, the gateway must not become the place where business logic lives.

## Considered options

1. Expose every service publicly. Simpler routing, but a larger attack surface and duplicated infrastructure logic.
2. A BFF per client. Flexible, but an unnecessary layer for a single web client.
3. One api-gateway. Unified validation, auth, CORS, rate limiting, and response aggregation.

## Decision

`api-gateway` is the only service with an HTTP port. It receives `/api` from nginx, validates DTOs, checks JWTs, applies rate limiting, and calls services over RPC. users-service and posts-service have no HTTP ports. The gateway stays thin: call orchestration, not business rules.

## Consequences

Easier: one place for auth, CORS, errors, and OpenAPI. Internal services are not exposed. nginx knows only one upstream.

Harder: the gateway is a single point of failure and a potential bottleneck. Its latency adds to service latency. As clients grow (web, mobile), a separate BFF or an ingress-level gateway may be needed.

## Links

- [deploy/nginx/default.conf](../../../deploy/nginx/default.conf)
- [ADR 0002](0002-rabbitmq-rpc.md)
