# 0014. RPC resilience

**Language:** English · [Русский](../../ru/adr/0014-rpc-resilience.md)

- **Status:** accepted
- **Date:** 2026-12-12
- **Context:** [Architecture](../architecture.md), [ADR 0002](0002-rabbitmq-rpc.md), [ADR 0005](0005-api-gateway-single-entry.md)

## Context and problem

Services talk over RabbitMQ RPC. Without a timeout, a stuck or unavailable service holds the HTTP request, accumulates connections, and drags the gateway down. Transport errors arrive in different shapes, and every caller handles them its own way.

## Considered options

1. Leave it as is and rely on client timeouts. The error still surfaces late and without a shared code.
2. Use `@nestjs/resilience` in every service. The library supports retry and a circuit breaker, but the configuration is duplicated, and `ClientProxy` and `RpcResult` still need wrapping.
3. A shared `@social-network/rpc` package with a wrapper over `ClientProxy`. One place for the policies and one error type.

## Decision

The `packages/rpc` package provides `ResilientRpcClient`.

- The call timeout is 5 seconds by default and configurable through `timeoutMs`.
- Retry is one extra attempt with a 150 ms delay.
- The circuit breaker is per pattern: after 5 failures the circuit opens for 15 seconds. While open, a call fails immediately without touching the broker.
- Once attempts are exhausted, it throws `RpcUnavailableError` with the `service_unavailable` code.
- The gateway turns that error into `503 service_unavailable`; services turn it into `ServiceUnavailableException`.
- A successful response resets the failure count for the pattern.
- `RmqAckInterceptor` acknowledges a delivery after a successful handler and nacks it on failure. Without it, with `noAck: false`, a queue hits the prefetch limit and stops delivering messages.
- A hybrid application connects the microservice with `inheritAppConfig: true`. Otherwise global interceptors from `APP_INTERCEPTOR` do not reach the RPC context.

## Consequences

Simpler: failure behavior is the same in every service, the error is typed, and a stuck call does not hold a request forever.

Harder: retry may repeat a non-idempotent operation. So retry is limited to one attempt, and mutating operations must be idempotent at the database layer. The circuit breaker lives in process memory and is not shared between replicas.

## Links

- [Architecture](../architecture.md)
- [ADR 0002](0002-rabbitmq-rpc.md)
- [ADR 0005](0005-api-gateway-single-entry.md)
- [Testing](../testing.md)
