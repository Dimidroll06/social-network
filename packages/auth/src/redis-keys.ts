const PREFIX = 'auth';

export const authRedisKeys = {
  accessDenied: (tokenId: string): string => `${PREFIX}:access:denied:${tokenId}`,
  refresh: (tokenId: string): string => `${PREFIX}:refresh:${tokenId}`,
  refreshUsed: (tokenId: string): string => `${PREFIX}:refresh:used:${tokenId}`,
  refreshUser: (userId: string): string => `${PREFIX}:refresh:user:${userId}`,
  revokedAfter: (userId: string): string => `${PREFIX}:user:revoked-after:${userId}`,
} as const;
