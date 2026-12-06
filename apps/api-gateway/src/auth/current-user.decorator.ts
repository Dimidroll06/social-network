import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { type AccessTokenClaims, AUTH_ERROR_CODES } from '@social-network/contracts';
import type { AuthenticatedRequest } from './auth.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccessTokenClaims => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (request.user === undefined) {
      throw new UnauthorizedException({
        code: AUTH_ERROR_CODES.Unauthorized,
        message: 'Authentication required',
      });
    }

    return request.user;
  },
);
