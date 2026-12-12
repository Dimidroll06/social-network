import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  POST_ERROR_CODES,
  PROFILE_ERROR_CODES,
  type RpcError,
} from '@social-network/contracts';
import { toHttpException } from './rpc-error.mapper';

function error(code: RpcError['code'], message = 'failure'): RpcError {
  return { code, message };
}

describe('toHttpException', () => {
  it.each([
    [POST_ERROR_CODES.NotFound, NotFoundException, HttpStatus.NOT_FOUND],
    [POST_ERROR_CODES.Forbidden, ForbiddenException, HttpStatus.FORBIDDEN],
    [PROFILE_ERROR_CODES.Hidden, ForbiddenException, HttpStatus.FORBIDDEN],
    [AUTH_ERROR_CODES.RoleNotFound, NotFoundException, HttpStatus.NOT_FOUND],
    [AUTH_ERROR_CODES.SystemRole, ConflictException, HttpStatus.CONFLICT],
    [AUTH_ERROR_CODES.LastAdmin, ConflictException, HttpStatus.CONFLICT],
    ['too_many_requests', HttpException, HttpStatus.TOO_MANY_REQUESTS],
    ['service_unavailable', ServiceUnavailableException, HttpStatus.SERVICE_UNAVAILABLE],
  ] as const)('maps %s to HTTP %s', (code, exceptionClass, status) => {
    expect.hasAssertions();

    const exception = toHttpException(error(code));

    expect(exception).toBeInstanceOf(exceptionClass);
    expect(exception.getStatus()).toBe(status);
    expect(exception.getResponse()).toMatchObject({ code, message: 'failure' });
  });
});
