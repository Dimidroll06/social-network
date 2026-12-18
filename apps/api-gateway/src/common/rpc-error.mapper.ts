/* eslint-disable typescript/switch-exhaustiveness-check, unicorn/switch-case-braces */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  POST_ERROR_CODES,
  PROFILE_ERROR_CODES,
  type RpcError,
  USER_ERROR_CODES,
} from '@social-network/contracts';

export function toHttpException(error: RpcError): HttpException {
  const response = {
    code: error.code,
    message: error.message,
  };

  switch (error.code) {
    case AUTH_ERROR_CODES.CurrentPasswordInvalid:
      return new BadRequestException(response);
    case AUTH_ERROR_CODES.EmailTaken:
    case AUTH_ERROR_CODES.UsernameTaken:
    case AUTH_ERROR_CODES.SystemRole:
    case AUTH_ERROR_CODES.LastAdmin:
      return new ConflictException(response);
    case AUTH_ERROR_CODES.InvalidCredentials:
    case AUTH_ERROR_CODES.InvalidToken:
    case AUTH_ERROR_CODES.RefreshReused:
    case AUTH_ERROR_CODES.TokenExpired:
    case AUTH_ERROR_CODES.Unauthorized:
      return new UnauthorizedException(response);
    case AUTH_ERROR_CODES.PermissionDenied:
    case POST_ERROR_CODES.Forbidden:
    case PROFILE_ERROR_CODES.Hidden:
      return new ForbiddenException(response);
    case AUTH_ERROR_CODES.RoleNotFound:
    case USER_ERROR_CODES.NotFound:
    case POST_ERROR_CODES.NotFound:
    case 'not_found':
      return new NotFoundException(response);
    case USER_ERROR_CODES.FollowSelf:
    case 'bad_request':
    case 'validation_error':
      return new BadRequestException(response);
    case 'conflict':
      return new ConflictException(response);
    case 'too_many_requests':
      return new HttpException(response, HttpStatus.TOO_MANY_REQUESTS);
    case 'deadline_exceeded':
      return new GatewayTimeoutException(response);
    case 'request_in_progress':
    case 'service_unavailable':
      return new ServiceUnavailableException(response);
    case 'internal_error':
      return new InternalServerErrorException(response);
    default:
      return new BadRequestException(response);
  }
}
