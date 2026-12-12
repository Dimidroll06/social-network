import {
  apiErrorSchema,
  type AuditPage,
  type AuthIdentity,
  type AuthSession,
  type AuthTokens,
  type ChangeIdentityBody,
  type CreatePostBody,
  type FollowState,
  type LikeState,
  type LoginRequest,
  type OwnProfile,
  type PermissionCode,
  type PermissionsListResponse,
  type PostView,
  type PostViewPage,
  type RegisterRequest,
  type RoleCode,
  type RolesListResponse,
  type SuccessResponse,
  type UpdatePostBody,
  type UpdatePrivacyBody,
  type UpdateProfileBody,
  type UserProfile,
  type UserRolesGetResponse,
  type UsersPage,
} from '@social-network/contracts';
import { API_GATEWAY_URL } from '../config';

const REFRESH_TOKEN_KEY = 'social-network.refresh-token';

const clientMessages = {
  network: 'Could not reach the server',
  noDescription: 'The server returned an error without details',
  sessionExpired: 'Your session has expired. Sign in again.',
};

export function setClientMessages(next: Partial<typeof clientMessages>): void {
  Object.assign(clientMessages, next);
}

type HttpMethod = 'DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT';

interface RequestOptions {
  allowRefresh?: boolean;
  body?: unknown;
  method?: HttpMethod;
  query?: Record<string, number | string | undefined>;
  skipAuth?: boolean;
}

export interface PageParams {
  cursor?: string;
  limit?: number;
}

export interface SearchParams extends PageParams {
  q: string;
}

export interface CreateRoleInput {
  code: RoleCode;
  description?: string | null;
  name: string;
  permissions: PermissionCode[];
}

export interface UpdateRoleInput {
  description?: string | null;
  name?: string;
  permissions?: PermissionCode[];
}

export interface AuditParams extends PageParams {
  targetId?: string;
  targetType?: string;
}

export class ApiClientError extends Error {
  readonly code: string;

  readonly statusCode: number;

  readonly details: unknown;

  constructor(message: string, code: string, statusCode: number, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export type SessionListener = (session: AuthSession | null) => void;

let accessToken: string | null = null;
let sessionListener: SessionListener | null = null;
let refreshPromise: Promise<AuthSession> | null = null;

function getRefreshToken(): string | null {
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  return getRefreshToken();
}

export function setSessionListener(listener: SessionListener | null): void {
  sessionListener = listener;
}

function notifySession(session: AuthSession | null): void {
  sessionListener?.(session);
}

function storeTokens(tokens: AuthTokens): void {
  accessToken = tokens.accessToken;
  window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function clearSession(): void {
  accessToken = null;
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  notifySession(null);
}

function buildQuery(query: Record<string, number | string | undefined>): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }

  const encoded = params.toString();

  return encoded.length > 0 ? `?${encoded}` : '';
}

function extractMessage(payload: unknown): string {
  if (typeof payload === 'object' && payload !== null && 'message' in payload) {
    const value = (payload as Record<string, unknown>).message;

    if (typeof value === 'string' && value.length > 0) {
      return value;
    }
  }

  return clientMessages.noDescription;
}

function statusToCode(statusCode: number): string {
  switch (statusCode) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 429:
      return 'too_many_requests';
    case 503:
      return 'service_unavailable';
    default:
      return 'internal_error';
  }
}

function toApiError(statusCode: number, payload: unknown): ApiClientError {
  const parsed = apiErrorSchema.safeParse(payload);

  if (parsed.success) {
    return new ApiClientError(
      parsed.data.message,
      parsed.data.code,
      parsed.data.statusCode,
      parsed.data.details,
    );
  }

  return new ApiClientError(extractMessage(payload), statusToCode(statusCode), statusCode);
}

async function parseRequestBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (text.length === 0) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function unauthorizedError(): ApiClientError {
  return new ApiClientError(clientMessages.sessionExpired, 'auth.unauthorized', 401);
}

async function performRefresh(): Promise<AuthSession> {
  const refreshToken = getRefreshToken();

  if (refreshToken === null) {
    throw unauthorizedError();
  }

  const session = await request<AuthSession>('/auth/refresh', {
    allowRefresh: false,
    body: { refreshToken },
    method: 'POST',
    skipAuth: true,
  });

  storeTokens(session.tokens);

  return session;
}

async function refreshAccessToken(): Promise<AuthSession> {
  refreshPromise ??= performRefresh().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

export async function refreshSession(): Promise<AuthSession> {
  try {
    const session = await refreshAccessToken();

    notifySession(session);

    return session;
  } catch (error) {
    clearSession();
    throw error;
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const skipAuth = options.skipAuth ?? false;
  const allowRefresh = options.allowRefresh ?? true;
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!skipAuth && accessToken !== null) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const query = options.query === undefined ? '' : buildQuery(options.query);
  let response: Response;

  try {
    response = await fetch(`${API_GATEWAY_URL}${path}${query}`, {
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      headers,
      method,
    });
  } catch {
    throw new ApiClientError(clientMessages.network, 'network_error', 0);
  }

  if (response.status === 401 && !skipAuth && allowRefresh) {
    if (getRefreshToken() === null) {
      clearSession();
    } else {
      await refreshSession();

      return request<T>(path, { ...options, allowRefresh: false });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await parseRequestBody(response);

  if (!response.ok) {
    if (response.status === 401) {
      clearSession();
    }

    throw toApiError(response.status, payload);
  }

  return payload as T;
}

export async function register(body: RegisterRequest): Promise<AuthSession> {
  const session = await request<AuthSession>('/auth/register', {
    allowRefresh: false,
    body,
    method: 'POST',
    skipAuth: true,
  });

  storeTokens(session.tokens);
  notifySession(session);

  return session;
}

export async function login(body: LoginRequest): Promise<AuthSession> {
  const session = await request<AuthSession>('/auth/login', {
    allowRefresh: false,
    body,
    method: 'POST',
    skipAuth: true,
  });

  storeTokens(session.tokens);
  notifySession(session);

  return session;
}

export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();

  try {
    if (refreshToken !== null) {
      await request<SuccessResponse>('/auth/logout', {
        body: { refreshToken },
        method: 'POST',
      });
    }
  } catch {
    // The local session is dropped even when the server cannot revoke it.
  } finally {
    clearSession();
  }
}

export async function me(): Promise<AuthIdentity> {
  return request<AuthIdentity>('/auth/me');
}

export async function getOwnProfile(): Promise<OwnProfile> {
  return request<OwnProfile>('/users/me');
}

export async function updateOwnProfile(body: UpdateProfileBody): Promise<OwnProfile> {
  return request<OwnProfile>('/users/me', { body, method: 'PATCH' });
}

export async function updatePrivacy(body: UpdatePrivacyBody): Promise<OwnProfile> {
  return request<OwnProfile>('/users/me/privacy', { body, method: 'PATCH' });
}

export async function changeIdentity(body: ChangeIdentityBody): Promise<AuthSession> {
  const session = await request<AuthSession>('/users/me/identity', {
    body,
    method: 'PATCH',
  });

  storeTokens(session.tokens);
  notifySession(session);

  return session;
}

export async function getProfile(username: string): Promise<UserProfile> {
  return request<UserProfile>(`/users/${encodeURIComponent(username)}`);
}

export async function searchUsers(params: SearchParams): Promise<UsersPage> {
  return request<UsersPage>('/users/search', {
    query: { cursor: params.cursor, limit: params.limit, q: params.q },
  });
}

export async function followUser(username: string): Promise<FollowState> {
  return request<FollowState>(`/users/${encodeURIComponent(username)}/follow`, {
    method: 'POST',
  });
}

export async function unfollowUser(username: string): Promise<FollowState> {
  return request<FollowState>(`/users/${encodeURIComponent(username)}/follow`, {
    method: 'DELETE',
  });
}

export async function listFollowers(username: string, params: PageParams = {}): Promise<UsersPage> {
  return request<UsersPage>(`/users/${encodeURIComponent(username)}/followers`, {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

export async function listFollowing(username: string, params: PageParams = {}): Promise<UsersPage> {
  return request<UsersPage>(`/users/${encodeURIComponent(username)}/following`, {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

export async function createPost(text: string): Promise<PostView> {
  const body: CreatePostBody = { text };

  return request<PostView>('/posts', { body, method: 'POST' });
}

export async function updatePost(postId: string, text: string): Promise<PostView> {
  const body: UpdatePostBody = { text };

  return request<PostView>(`/posts/${encodeURIComponent(postId)}`, { body, method: 'PATCH' });
}

export async function deletePost(postId: string): Promise<void> {
  await request<SuccessResponse>(`/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' });
}

export async function getPost(postId: string): Promise<PostView> {
  return request<PostView>(`/posts/${encodeURIComponent(postId)}`);
}

export async function getFeed(params: PageParams = {}): Promise<PostViewPage> {
  return request<PostViewPage>('/feed', {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

export async function getUserPosts(
  username: string,
  params: PageParams = {},
): Promise<PostViewPage> {
  return request<PostViewPage>(`/users/${encodeURIComponent(username)}/posts`, {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

export async function likePost(postId: string): Promise<LikeState> {
  return request<LikeState>(`/posts/${encodeURIComponent(postId)}/like`, { method: 'POST' });
}

export async function unlikePost(postId: string): Promise<LikeState> {
  return request<LikeState>(`/posts/${encodeURIComponent(postId)}/like`, { method: 'DELETE' });
}

export async function listRoles(): Promise<RolesListResponse> {
  return request<RolesListResponse>('/admin/roles');
}

export async function createRole(input: CreateRoleInput): Promise<SuccessResponse> {
  return request<SuccessResponse>('/admin/roles', { body: input, method: 'POST' });
}

export async function updateRole(roleId: string, input: UpdateRoleInput): Promise<SuccessResponse> {
  return request<SuccessResponse>(`/admin/roles/${encodeURIComponent(roleId)}`, {
    body: input,
    method: 'PATCH',
  });
}

export async function deleteRole(roleId: string): Promise<SuccessResponse> {
  return request<SuccessResponse>(`/admin/roles/${encodeURIComponent(roleId)}`, {
    method: 'DELETE',
  });
}

export async function listPermissions(): Promise<PermissionsListResponse> {
  return request<PermissionsListResponse>('/admin/permissions');
}

export async function getUserRoles(userId: string): Promise<UserRolesGetResponse> {
  return request<UserRolesGetResponse>(`/admin/users/${encodeURIComponent(userId)}/roles`);
}

export async function setUserRoles(
  userId: string,
  roleCodes: RoleCode[],
): Promise<SuccessResponse> {
  return request<SuccessResponse>(`/admin/users/${encodeURIComponent(userId)}/roles`, {
    body: { roleCodes },
    method: 'PUT',
  });
}

export async function listAudit(params: AuditParams = {}): Promise<AuditPage> {
  return request<AuditPage>('/admin/audit', {
    query: {
      cursor: params.cursor,
      limit: params.limit,
      targetId: params.targetId,
      targetType: params.targetType,
    },
  });
}
