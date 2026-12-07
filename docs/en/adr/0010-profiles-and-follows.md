# 0010. Profiles, follows, and identity changes in users-service

**Language:** English · [Русский](../../ru/adr/0010-profiles-and-follows.md)

- **Status:** accepted
- **Date:** 2026-12-08
- **Context:** [Architecture](../architecture.md), [Database](../database.md), [ADR 0009](0009-extract-auth-service.md)

## Context and problem

After extracting auth-service, a user could sign up, log in, and change a password. There were no profiles, follows, or search. The MVP needs a public profile, profile editing, follows, counters, and username search. Avatars and media stay in M2.

Changing email and username is a separate question. An access token carries email and username claims, so after an identity change the old tokens disagree with the database. There must be a clear way to refresh the session.

## Considered options

1. Keep profile and follows in auth-service. Wrong ownership: auth-service does not own identity, and profiles are a product concern of users-service.
2. Add a separate profile-service. Too much for the current scope and one more database. The users-service boundary holds.
3. Add profile and follows to users-service. Fewer services, one transaction per follow/unfollow, identity stays in one place.

For usernames there are two options: keep the entered case and compare case-insensitively, or lowercase everything. The first is better for display, the second is simpler for uniqueness. The decision is to keep both forms.

## Decision

Profiles, follows, and search live in users-service.

- Profile fields: `display_name`, `bio`, `birthday`, without avatar or links. `birthday` is a `date` with an age range of 13–120.
- `username` keeps the entered case, `username_lower` is the unique index and lookup key. Follow and search are case-insensitive.
- Follows use a `follows` table with a composite `(follower_id, following_id)` key and cascading deletes. Self-follow is rejected by the application and a `CHECK` constraint.
- `followers_count` and `following_count` are denormalized on `users`. Follow and unfollow change the relation and both counters in one transaction. A repeated follow is idempotent.
- Follower and following lists use cursor pagination. The cursor is base64 of the composite follow key.
- Search uses `contains` over `username_lower` and `display_name`. Larger datasets will need `pg_trgm`.
- A public profile does not expose email. The own profile (`GET /users/me`) does.
- `users.identity.findById` is unchanged: auth-service still receives only `id`, `email`, `username`, and `createdAt`.

Changing email and username:

- requires the current password, until email verification exists;
- checks email and username uniqueness case-insensitively;
- after updating identity, revokes every session and issues a new token pair through `auth.issueSession`;
- old access tokens stop working after the revocation mark, and new tokens carry current claims.

Password changes stay separate: they do not touch identity and also revoke sessions.

Permissions: profile reads, follows, and lists use `profile:read`; profile edits and identity changes use `profile:write`. A separate `profile:follow` permission is not introduced while following is treated as reading another profile.

## Consequences

Simpler: profile and follows change in one transaction, identity and passwords stay in one service, and the gateway does not know storage details. Case-insensitive usernames do not create duplicates.

Harder: an identity change is a distributed operation. If auth-service does not answer after the identity update, the user keeps the old password but has new email/username and must log in again. There is no cross-database rollback. Counters are denormalized and can drift after manual edits — they need reconciliation against `follows`.

Account privacy (hidden birthday, hidden follows, private profile) is not implemented. It is a separate task so that profile storage and visibility rules are not mixed.

## Links

- [Architecture](../architecture.md)
- [Database](../database.md)
- [ADR 0009](0009-extract-auth-service.md)
- [Testing](../testing.md)
