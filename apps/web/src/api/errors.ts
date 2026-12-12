import { ApiClientError } from './client';

let fallbackMessage = 'The request failed. Try again.';

export function setErrorFallback(message: string): void {
  fallbackMessage = message;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }

  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }

  return fallbackMessage;
}

export function isApiCode(error: unknown, code: string): boolean {
  return error instanceof ApiClientError && error.code === code;
}
