# 0012. Profile privacy and field visibility

**Language:** English · [Русский](../../ru/adr/0012-profile-privacy.md)

- **Status:** accepted
- **Date:** 2026-12-12
- **Context:** [Architecture](../architecture.md), [Database](../database.md), [ADR 0010](0010-profiles-and-follows.md)

## Context and problem

Profiles and follows exist, but everything is public. Users need to hide individual fields and close an account. Requirements: an `isPrivate` switch, visibility for `display_name`, `bio`, `birthday`, and follow lists, and hidden counters. A separate question is what counts as a friend and what happens to old usernames.

## Considered options

1. Follow requests with manual approval. Familiar for private accounts, but it adds request state, a queue, and extra screens. Too much for M1.
2. Immediate follow, with privacy only hiding content. Less code, and follow stays idempotent.
3. A separate privacy service. An unnecessary boundary and one more database for the current scope.

For audiences there are two options: a boolean per field or a shared enum. Booleans grow quickly; an enum is easier to extend.

## Decision

Privacy lives in `users-service` on the `users` table.

- `isPrivate` hides posts and profile fields from everyone except the owner and friends.
- Four audiences: `display_name_visibility`, `bio_visibility`, `birthday_visibility`, and `follow_lists_visibility`. Values are `everyone`, `friends`, `nobody`.
- `friends` means a mutual follow. Follow stays immediate, with no requests. `relationship` is `self`, `friend`, `follower`, `following`, or `none`.
- `follow_lists_visibility` hides the follow lists and both counters. Hidden fields come back as `null`, and hidden lists return `profile.hidden`.
- The profile returns `canViewPosts` and `canViewFollowLists`. posts-service checks post access through `users.canView.content` so the rule is not duplicated in two services.
- Username aliases are intentionally not kept. A rename releases the old value, and someone else can take it. Identity is the `id`, not the username.

## Consequences

Simpler: there is no request state, follow stays a single transaction, and the visibility rules live in one place and are reused over RPC.

Harder: a private account still gains followers without confirmation. Old username links break after a rename. The application computes visibility, so database queries do not filter fields on their own.

## Links

- [Architecture](../architecture.md)
- [Database](../database.md)
- [ADR 0010](0010-profiles-and-follows.md)
- [Testing](../testing.md)
