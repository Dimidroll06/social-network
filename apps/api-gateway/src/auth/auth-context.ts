import { toAuthPrincipal } from '@social-network/auth';
import type { AccessTokenClaims, AuthContext } from '@social-network/contracts';

export function authContext(user: AccessTokenClaims): AuthContext {
  return { principal: toAuthPrincipal(user) };
}
