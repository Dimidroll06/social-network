import type { AccessTokenClaims } from '@social-network/contracts';
import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenClaims;
}
