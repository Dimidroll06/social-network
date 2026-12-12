/* eslint-disable eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, unicorn/switch-case-braces */
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { API_ERROR_CODES, type ApiErrorCode } from '@social-network/contracts';
import type { Request, Response } from 'express';

const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_UNPROCESSABLE_ENTITY = 422;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const HTTP_SERVICE_UNAVAILABLE = 503;

interface ErrorBody {
  code?: unknown;
  details?: unknown;
  message?: unknown;
}

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === 'string' && (API_ERROR_CODES as readonly string[]).includes(value);
}

function defaultCodeForStatus(status: number): ApiErrorCode {
  switch (status) {
    case HTTP_BAD_REQUEST:
      return 'bad_request';
    case HTTP_UNAUTHORIZED:
      return 'unauthorized';
    case HTTP_FORBIDDEN:
      return 'forbidden';
    case HTTP_NOT_FOUND:
      return 'not_found';
    case HTTP_CONFLICT:
      return 'conflict';
    case HTTP_UNPROCESSABLE_ENTITY:
      return 'validation_error';
    case HTTP_TOO_MANY_REQUESTS:
      return 'too_many_requests';
    case HTTP_SERVICE_UNAVAILABLE:
      return 'service_unavailable';
    default:
      return 'internal_error';
  }
}

function pickMessage(body: unknown, status: number): string {
  if (typeof body === 'string' && body.length > 0) {
    return body;
  }

  if (typeof body === 'object' && body !== null) {
    const { message } = body as ErrorBody;

    if (typeof message === 'string' && message.length > 0) {
      return message;
    }

    if (Array.isArray(message)) {
      return message.join('; ');
    }
  }

  return HttpStatus[status] ?? 'Error';
}

function pickDetails(body: unknown): unknown {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }

  const { details } = body as ErrorBody;

  return details;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request & { id?: string }>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const parsed = typeof body === 'object' && body !== null ? (body as ErrorBody) : {};
      const code = isApiErrorCode(parsed.code) ? parsed.code : defaultCodeForStatus(status);

      response.status(status).json({
        code,
        details: pickDetails(body),
        message: pickMessage(body, status),
        path: request.originalUrl,
        requestId: request.id,
        statusCode: status,
        timestamp: new Date().toISOString(),
      });

      return;
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));

    response.status(HTTP_INTERNAL_SERVER_ERROR).json({
      code: 'internal_error',
      message: 'Internal server error',
      path: request.originalUrl,
      requestId: request.id,
      statusCode: HTTP_INTERNAL_SERVER_ERROR,
      timestamp: new Date().toISOString(),
    });
  }
}
