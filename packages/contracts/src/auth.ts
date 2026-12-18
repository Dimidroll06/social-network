/* eslint-disable eslint/exports-last, eslint/no-magic-numbers */
import { z } from 'zod';

export const ROLE_CODES = {
  Admin: 'admin',
  User: 'user',
} as const;

export const roleCodeSchema = z.string().min(1).max(64);

export type RoleCode = z.infer<typeof roleCodeSchema>;

export const PERMISSIONS = {
  AdminManage: 'admin:manage',
  AuthChangePassword: 'auth:change-password',
  PostCreate: 'post:create',
  PostDelete: 'post:delete',
  PostLike: 'post:like',
  PostRead: 'post:read',
  PostUpdate: 'post:update',
  ProfileRead: 'profile:read',
  ProfileWrite: 'profile:write',
} as const;

export const permissionCodeSchema = z.string().min(1).max(100);

export type PermissionCode = z.infer<typeof permissionCodeSchema>;

export const userIdentitySchema = z.strictObject({
  email: z.email(),
  id: z.uuid(),
  username: z.string().min(1).max(64),
});

export type UserIdentity = z.infer<typeof userIdentitySchema>;

export const publicUserSchema = userIdentitySchema.extend({
  createdAt: z.iso.datetime(),
});

export type PublicUser = z.infer<typeof publicUserSchema>;

export const authTokensSchema = z.strictObject({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  refreshToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
});

export type AuthTokens = z.infer<typeof authTokensSchema>;

export const authIdentitySchema = z.strictObject({
  permissions: z.array(permissionCodeSchema),
  roles: z.array(roleCodeSchema),
  user: userIdentitySchema,
});

export type AuthIdentity = z.infer<typeof authIdentitySchema>;

export const authSessionSchema = authIdentitySchema.extend({
  tokens: authTokensSchema,
  user: publicUserSchema,
});

export type AuthSession = z.infer<typeof authSessionSchema>;

export const authPrincipalSchema = z.strictObject({
  permissions: z.array(permissionCodeSchema),
  roles: z.array(roleCodeSchema),
  sessionId: z.uuid(),
  tokenId: z.uuid(),
  userId: z.uuid(),
});

export type AuthPrincipal = z.infer<typeof authPrincipalSchema>;

export const authContextSchema = z.strictObject({
  principal: authPrincipalSchema,
});

export type AuthContext = z.infer<typeof authContextSchema>;

export const usernameSchema = z.string().regex(/^[A-Za-z0-9_]{3,32}$/u);

export const displayNameSchema = z.string().trim().max(50);

export const bioSchema = z.string().trim().max(160);

const MIN_AGE = 13;
const MAX_AGE = 120;

function birthdayBoundary(age: number): number {
  const boundary = new Date();

  boundary.setUTCFullYear(boundary.getUTCFullYear() - age);

  return boundary.getTime();
}

export const birthdaySchema = z.iso.date().refine((value) => {
  const timestamp = new Date(`${value}T00:00:00.000Z`).getTime();

  return timestamp <= birthdayBoundary(MIN_AGE) && timestamp >= birthdayBoundary(MAX_AGE);
}, 'Birthday must belong to a person between 13 and 120 years old');

export const registerRequestSchema = z.strictObject({
  email: z.email(),
  password: z.string().min(8).max(128),
  username: usernameSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const loginRequestSchema = z.strictObject({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const refreshRequestSchema = z.strictObject({
  refreshToken: z.string().min(1),
});

export type RefreshRequest = z.infer<typeof refreshRequestSchema>;

export const logoutBodySchema = z.strictObject({
  refreshToken: z.string().min(1),
});

export type LogoutBody = z.infer<typeof logoutBodySchema>;

export const logoutRequestSchema = z.strictObject({
  auth: authContextSchema,
  refreshToken: z.string().min(1),
});

export type LogoutRequest = z.infer<typeof logoutRequestSchema>;

export const changePasswordBodySchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;

export const changePasswordRequestSchema = z.strictObject({
  auth: authContextSchema,
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

export const successResponseSchema = z.strictObject({
  success: z.literal(true),
});

export type SuccessResponse = z.infer<typeof successResponseSchema>;

export const accessTokenClaimsSchema = z.strictObject({
  aud: z.string().min(1),
  email: z.email(),
  exp: z.number().int().positive(),
  iat: z.number().int().nonnegative(),
  iss: z.string().min(1),
  jti: z.uuid(),
  permissions: z.array(permissionCodeSchema),
  roles: z.array(roleCodeSchema),
  sid: z.uuid(),
  sub: z.uuid(),
  type: z.literal('access'),
  username: z.string().min(1),
});

export type AccessTokenClaims = z.infer<typeof accessTokenClaimsSchema>;

export const refreshTokenClaimsSchema = z.strictObject({
  aud: z.string().min(1),
  exp: z.number().int().positive(),
  iat: z.number().int().nonnegative(),
  iss: z.string().min(1),
  jti: z.uuid(),
  sid: z.uuid(),
  sub: z.uuid(),
  type: z.literal('refresh'),
});

export type RefreshTokenClaims = z.infer<typeof refreshTokenClaimsSchema>;

export const AUTH_ERROR_CODES = {
  CurrentPasswordInvalid: 'auth.current_password_invalid',
  EmailTaken: 'auth.email_taken',
  InvalidCredentials: 'auth.invalid_credentials',
  InvalidToken: 'auth.invalid_token',
  LastAdmin: 'auth.last_admin',
  PermissionDenied: 'auth.permission_denied',
  RefreshReused: 'auth.refresh_reused',
  RoleNotFound: 'auth.role_not_found',
  SystemRole: 'auth.system_role',
  TokenExpired: 'auth.token_expired',
  Unauthorized: 'auth.unauthorized',
  UsernameTaken: 'auth.username_taken',
} as const;

export const USER_ERROR_CODES = {
  FollowSelf: 'users.follow_self',
  NotFound: 'users.not_found',
} as const;

export const POST_ERROR_CODES = {
  Forbidden: 'posts.forbidden',
  NotFound: 'posts.not_found',
} as const;

export const PROFILE_ERROR_CODES = {
  Hidden: 'profile.hidden',
} as const;

export const API_ERROR_CODES = [
  'validation_error',
  'bad_request',
  'unauthorized',
  'forbidden',
  'not_found',
  'conflict',
  'deadline_exceeded',
  'internal_error',
  'request_in_progress',
  'service_unavailable',
  'too_many_requests',
  USER_ERROR_CODES.FollowSelf,
  USER_ERROR_CODES.NotFound,
  POST_ERROR_CODES.Forbidden,
  POST_ERROR_CODES.NotFound,
  PROFILE_ERROR_CODES.Hidden,
  AUTH_ERROR_CODES.CurrentPasswordInvalid,
  AUTH_ERROR_CODES.EmailTaken,
  AUTH_ERROR_CODES.InvalidCredentials,
  AUTH_ERROR_CODES.InvalidToken,
  AUTH_ERROR_CODES.LastAdmin,
  AUTH_ERROR_CODES.PermissionDenied,
  AUTH_ERROR_CODES.RefreshReused,
  AUTH_ERROR_CODES.RoleNotFound,
  AUTH_ERROR_CODES.SystemRole,
  AUTH_ERROR_CODES.TokenExpired,
  AUTH_ERROR_CODES.Unauthorized,
  AUTH_ERROR_CODES.UsernameTaken,
] as const;

export const apiErrorCodeSchema = z.enum(API_ERROR_CODES);

export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

export const apiErrorSchema = z.strictObject({
  code: apiErrorCodeSchema,
  details: z.unknown().optional(),
  message: z.string().min(1),
  path: z.string().optional(),
  requestId: z.string().optional(),
  statusCode: z.number().int().min(400).max(599),
  timestamp: z.iso.datetime(),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export const rpcErrorSchema = z.strictObject({
  code: apiErrorCodeSchema,
  message: z.string().min(1),
});

export type RpcError = z.infer<typeof rpcErrorSchema>;

export interface RpcSuccess<TData> {
  data: TData;
  ok: true;
}

export interface RpcFailure {
  error: RpcError;
  ok: false;
}

export type RpcResult<TData> = RpcSuccess<TData> | RpcFailure;

export function rpcResultSchema<TData>(dataSchema: z.ZodType<TData>): z.ZodType<RpcResult<TData>> {
  return z.discriminatedUnion('ok', [
    z.strictObject({
      data: dataSchema,
      ok: z.literal(true),
    }),
    z.strictObject({
      error: rpcErrorSchema,
      ok: z.literal(false),
    }),
  ]);
}
