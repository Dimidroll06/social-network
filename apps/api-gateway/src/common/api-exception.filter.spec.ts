/* eslint-disable eslint/no-magic-numbers, typescript/no-unsafe-assignment */
import { type ArgumentsHost, BadRequestException, HttpException, Logger } from '@nestjs/common';
import { ApiExceptionFilter } from './api-exception.filter';

function createHost(
  url = '/auth/me',
  id = 'request-1',
): {
  host: ArgumentsHost;
  response: { body?: unknown; statusCode?: number; json: jest.Mock; status: jest.Mock };
} {
  const response = {
    json: jest.fn(),
    status: jest.fn(),
  };
  response.status.mockReturnValue(response);

  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ id, originalUrl: url }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  return { host, response };
}

describe('ApiExceptionFilter', () => {
  const filter = new ApiExceptionFilter();
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    // eslint-disable-next-line jest/prefer-mock-return-shorthand, unicorn/no-useless-undefined
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('serializes an HttpException into the unified error shape', () => {
    expect.hasAssertions();

    const { host, response } = createHost();
    const exception = new HttpException({ code: 'auth.invalid_token', message: 'Nope' }, 401);

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith({
      code: 'auth.invalid_token',
      details: undefined,
      message: 'Nope',
      path: '/auth/me',
      requestId: 'request-1',
      statusCode: 401,
      timestamp: expect.any(String),
    });
  });

  it('falls back to a status-based code', () => {
    expect.hasAssertions();

    const { host, response } = createHost();
    const exception = new BadRequestException('Broken input');

    filter.catch(exception, host);

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'bad_request',
        message: 'Broken input',
        statusCode: 400,
      }),
    );
  });

  it('joins validation messages', () => {
    expect.hasAssertions();

    const { host, response } = createHost();
    const exception = new BadRequestException({
      message: ['email is required', 'password is short'],
    });

    filter.catch(exception, host);

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'email is required; password is short',
      }),
    );
  });

  it('hides unexpected errors behind internal_error', () => {
    expect.hasAssertions();

    const { host, response } = createHost();
    const exception = new Error('database is on fire');

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'internal_error',
        message: 'Internal server error',
        statusCode: 500,
      }),
    );
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('database is on fire'));
  });

  it('maps HTTP 429 to too_many_requests', () => {
    expect.hasAssertions();

    const { host, response } = createHost();
    const exception = new HttpException('ThrottlerException: Too Many Requests', 429);

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(429);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'too_many_requests',
        message: 'ThrottlerException: Too Many Requests',
        statusCode: 429,
      }),
    );
  });
});
