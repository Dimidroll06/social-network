export class AuthTokenError extends Error {
  constructor(
    public readonly reason:
      'expired' | 'invalid_claims' | 'invalid_signature' | 'invalid_token' | 'wrong_type',
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AuthTokenError';
  }
}
