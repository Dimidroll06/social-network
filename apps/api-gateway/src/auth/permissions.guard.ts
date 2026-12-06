/* eslint-disable eslint/init-declarations, eslint/max-statements, unicorn/prefer-ternary */
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTH_ERROR_CODES } from '@social-network/contracts';
import type { AuthenticatedRequest } from './auth.types';
import { type PermissionRequirement, PERMISSIONS_KEY } from './permissions.decorator';

function hasPermission(granted: Set<string>, required: string[]): boolean {
  return required.every((permission) => granted.has(permission));
}

function hasAnyPermission(granted: Set<string>, required: string[]): boolean {
  return required.some((permission) => granted.has(permission));
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requirement = this.reflector.getAllAndOverride<PermissionRequirement>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requirement === undefined) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (request.user === undefined) {
      throw new UnauthorizedException({
        code: AUTH_ERROR_CODES.Unauthorized,
        message: 'Authentication required',
      });
    }

    const granted = new Set(request.user.permissions);
    let allowed: boolean;

    if (requirement.mode === 'any') {
      allowed = hasAnyPermission(granted, requirement.permissions);
    } else {
      allowed = hasPermission(granted, requirement.permissions);
    }

    if (!allowed) {
      throw new ForbiddenException({
        code: AUTH_ERROR_CODES.PermissionDenied,
        details: {
          mode: requirement.mode,
          required: requirement.permissions,
        },
        message: 'Permission denied',
      });
    }

    return true;
  }
}
