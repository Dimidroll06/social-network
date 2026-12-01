# 0002. Inter-service RPC over RabbitMQ

**Language:** English · [Русский](../../ru/adr/0002-rabbitmq-rpc.md)

- **Status:** accepted
- **Date:** 2026-12-01
- **Context:** [Architecture](../architecture.md), [ADR 0005](0005-api-gateway-single-entry.md)

## Context and problem

api-gateway must synchronously fetch data from users-service and posts-service. Services do not expose HTTP ports and must not know about each other. We need a transport with delivery acknowledgements that is easy to run locally and in Kubernetes without service discovery or sidecars.

## Considered options

1. HTTP between services. Simple, but requires discovery, load balancing, retries, and separate protection of internal traffic.
2. gRPC. Strict contracts and code generation, but extra tooling, protobuf, and streaming support that is not needed yet.
3. RabbitMQ request-response. Queues, acknowledgements, prefetch, a familiar transport already in the stack. NestJS supports it out of the box.
4. Kafka. Good for events and logs, but excessive for synchronous RPC and harder to operate locally.

## Decision

NestJS microservices on `Transport.RMQ`. Each service has a durable queue: `users-service`, `posts-service`, `api-gateway`. The gateway calls services through `ClientProxy.send`; services reply to `@MessagePattern`. Queues are durable, `noAck: false`, `prefetchCount: 10`. Patterns and message types live in the shared contracts package.

## Consequences

Easier: internal services have no HTTP ports, RabbitMQ holds the queue and survives consumer restarts, one transport for RPC and future events.

Harder: RPC errors are weakly typed; timeouts and a circuit breaker must be built in the gateway. There is no built-in service discovery: the queue name is effectively the address. Queue depth metrics and growth alerts are required. If RabbitMQ is down, the whole API degrades.

## Links

- [NestJS RabbitMQ transport](https://docs.nestjs.com/microservices/rabbitmq)
- [ADR 0004](0004-shared-contracts-package.md)
