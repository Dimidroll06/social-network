# 0011. Posts, feed, and the transactional outbox

**Language:** English · [Русский](../../ru/adr/0011-posts-feed-and-outbox.md)

- **Status:** accepted
- **Date:** 2026-12-12
- **Context:** [Architecture](../architecture.md), [Database](../database.md), [ADR 0010](0010-profiles-and-follows.md)

## Context and problem

M1 needs posts, a feed, and likes. A user already has a profile and follows, but there is nowhere to publish and read content. The minimum is create, edit, and delete a post, a feed of own posts and followed users, cursor pagination, and likes.

Likes add a consistency problem. The `like_count` field is denormalized, and updating it in the same transaction as the like is easy. But at scale, writing to the database and to the queue becomes a dual write: if RabbitMQ is down, the like is either lost or rolled back. The design must survive a broker outage.

## Considered options

1. Count `like_count` with a `COUNT` query per post. Bad for the feed: extra aggregates on every page.
2. Update the counter synchronously in the like transaction. Simple, but it does not publish events and couples the write to delivery.
3. Transactional outbox: write the like and the event in one transaction, publish through a relay, update the counter in a consumer. More code, but no dual write and redelivery.
4. CDC through Debezium. Extra infrastructure and operations for a learning project.

## Decision

Posts, feed, and likes live in `posts-service`.

- Cursor pagination follows `(created_at DESC, id DESC)`, backed by the `(user_id, created_at DESC, id DESC)` index. The cursor is the last post id.
- The feed combines the viewer posts and the posts of followed users. `posts-service` asks `users.feed.sources` and adds the `viewerId`. A private author is a source only when the viewer is their friend.
- Like and unlike are idempotent. The composite `(user_id, post_id)` key and `skipDuplicates` absorb a repeat, so a second request creates no duplicate.
- A like writes a `likes` row and an `outbox_events` row in one transaction.
- A relay publishes unpublished events to the `posts-service` queue every `OUTBOX_POLL_INTERVAL_MS` and sets `published_at`. Errors accumulate in `attempts` and `last_error`; after `OUTBOX_MAX_ATTEMPTS` the event is marked published.
- The consumer reads `post.liked` and `post.unliked`, validates the payload, and inserts `event_id` into `processed_events` with `skipDuplicates`. Redelivery does not change the counter.
- `like_count` converges with `likes` eventually. `posts.reconcileLikeCounts` repairs a drift under `admin:manage`.

## Consequences

Simpler: a like write does not depend on RabbitMQ availability, events can be redelivered, and the consumer is protected from duplicates. The feed and the profile read through one index.

Harder: the counter lags, and the UI must allow for it. There are extra tables, a relay, and a reconciliation command. Event order is not guaranteed, so the consumer applies a delta rather than an absolute value.

## Links

- [Architecture](../architecture.md)
- [Database](../database.md)
- [ADR 0010](0010-profiles-and-follows.md)
- [Testing](../testing.md)
