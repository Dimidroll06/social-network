/* eslint-disable eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, typescript/no-unnecessary-boolean-literal-compare */
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthTokenError } from '@social-network/auth';
import { AUTH_ERROR_CODES } from '@social-network/contracts';
import type { AuthenticatedRequest } from './auth.types';
import { IS_PUBLIC_KEY } from './public.decorator';
import { TokenVerifierService } from './token-verifier.service';

function extractBearerToken(request: AuthenticatedRequest): string | undefined {
  const header = request.headers.authorization;

  if (typeof header !== 'string') {
    return undefined;
  }

  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || token === undefined || token.length === 0) {
    return undefined;
  }

  return token;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenVerifierService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic === true) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request);

    if (token === undefined) {
      throw new UnauthorizedException({
        code: AUTH_ERROR_CODES.Unauthorized,
        message: 'Authentication required',
      });
    }

    try {
      request.user = await this.tokens.verify(token);
      return true;
    } catch (error) {
      if (error instanceof AuthTokenError) {
        throw new UnauthorizedException({
          code:
            error.reason === 'expired'
              ? AUTH_ERROR_CODES.TokenExpired
              : AUTH_ERROR_CODES.InvalidToken,
          message: error.message,
        });
      }

      throw error;
    }
  }
}
