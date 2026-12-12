import { ApiClientError } from './client';

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }

  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }

  return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
}

export function isApiCode(error: unknown, code: string): boolean {
  return error instanceof ApiClientError && error.code === code;
}
