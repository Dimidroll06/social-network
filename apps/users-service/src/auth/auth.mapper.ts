import type { PublicUser, UserIdentity } from '@social-network/contracts';
import type { UserRecord } from '../users/users.repository';

export function toUserIdentity(user: UserRecord): UserIdentity {
  return {
    email: user.email,
    id: user.id,
    username: user.username,
  };
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    ...toUserIdentity(user),
    createdAt: user.createdAt.toISOString(),
  };
}
