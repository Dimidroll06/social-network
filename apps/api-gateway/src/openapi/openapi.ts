/* eslint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, typescript/no-deprecated */
import {
  OpenApiGeneratorV31,
  OpenAPIRegistry,
  type ResponseConfig,
  zodToOpenAPIRegistry,
} from '@asteasolutions/zod-to-openapi';
import {
  apiErrorSchema,
  auditPageSchema,
  authIdentitySchema,
  authSessionSchema,
  authTokensSchema,
  changeIdentityBodySchema,
  changePasswordBodySchema,
  createPostBodySchema,
  feedQuerySchema,
  followStateSchema,
  likeStateSchema,
  loginRequestSchema,
  logoutBodySchema,
  ownProfileSchema,
  paginationQuerySchema,
  permissionRecordSchema,
  permissionsListResponseSchema,
  postSchema,
  postViewPageSchema,
  postViewSchema,
  privacySettingsSchema,
  publicUserSchema,
  refreshRequestSchema,
  registerRequestSchema,
  roleAuditEntrySchema,
  roleRecordSchema,
  rolesListResponseSchema,
  searchUsersQuerySchema,
  successResponseSchema,
  updatePostBodySchema,
  updatePrivacyBodySchema,
  updateProfileBodySchema,
  userIdentitySchema,
  userProfileSchema,
  userRolesGetResponseSchema,
  usersPageSchema,
  userSummarySchema,
} from '@social-network/contracts';
import { z } from 'zod';
import {
  auditQuerySchema,
  createRoleBodySchema,
  maintenanceResultSchema,
  setUserRolesBodySchema,
  updateRoleBodySchema,
} from '../admin/admin.schemas';

type OpenApiDocument = ReturnType<OpenApiGeneratorV31['generateDocument']>;

const BEARER_SECURITY = [{ bearerAuth: [] }];

const componentDefinitions: OpenAPIRegistry['definitions'] = [];

function registerSchema(name: string, schema: z.ZodType): z.ZodType {
  zodToOpenAPIRegistry.add(schema, { _internal: { refId: name } });
  componentDefinitions.push({ schema, type: 'schema' });

  return schema;
}

function json(schema: z.ZodType): Record<string, { schema: z.ZodType }> {
  return { 'application/json': { schema } };
}

function errorResponse(description: string): ResponseConfig {
  return { content: json(apiErrorSchema), description };
}

const ERROR_RESPONSES = {
  badRequest: errorResponse('Invalid request payload or parameters'),
  conflict: errorResponse('The request conflicts with the current state'),
  forbidden: errorResponse('The authenticated user is not allowed to perform this action'),
  notFound: errorResponse('The requested resource does not exist'),
  serviceUnavailable: errorResponse('A downstream service is unavailable'),
  tooManyRequests: errorResponse('Rate limit exceeded'),
  unauthorized: errorResponse('Authentication is required or the token is invalid'),
} as const;

function pageParams(name: string): z.ZodObject<Record<string, z.ZodType>> {
  return z.object({ [name]: z.string().min(1) });
}

function uuidParams(name: string): z.ZodObject<Record<string, z.ZodType>> {
  return z.object({ [name]: z.uuid() });
}

function registerComponents(): void {
  componentDefinitions.push({
    component: {
      bearerFormat: 'JWT',
      scheme: 'bearer',
      type: 'http',
    },
    componentType: 'securitySchemes',
    name: 'bearerAuth',
    type: 'component',
  });

  registerSchema('ApiError', apiErrorSchema);
  registerSchema('UserIdentity', userIdentitySchema);
  registerSchema('PublicUser', publicUserSchema);
  registerSchema('AuthTokens', authTokensSchema);
  registerSchema('AuthIdentity', authIdentitySchema);
  registerSchema('AuthSession', authSessionSchema);
  registerSchema('RegisterRequest', registerRequestSchema);
  registerSchema('LoginRequest', loginRequestSchema);
  registerSchema('RefreshRequest', refreshRequestSchema);
  registerSchema('LogoutBody', logoutBodySchema);
  registerSchema('ChangePasswordBody', changePasswordBodySchema);
  registerSchema('ChangeIdentityBody', changeIdentityBodySchema);

  registerSchema('UserSummary', userSummarySchema);
  registerSchema('UserProfile', userProfileSchema);
  registerSchema('OwnProfile', ownProfileSchema);
  registerSchema('PrivacySettings', privacySettingsSchema);
  registerSchema('UsersPage', usersPageSchema);
  registerSchema('FollowState', followStateSchema);
  registerSchema('UpdateProfileBody', updateProfileBodySchema);
  registerSchema('UpdatePrivacyBody', updatePrivacyBodySchema);

  registerSchema('Post', postSchema);
  registerSchema('PostView', postViewSchema);
  registerSchema('PostViewPage', postViewPageSchema);
  registerSchema('LikeState', likeStateSchema);
  registerSchema('CreatePostBody', createPostBodySchema);
  registerSchema('UpdatePostBody', updatePostBodySchema);
  registerSchema('FeedQuery', feedQuerySchema);

  registerSchema('PermissionRecord', permissionRecordSchema);
  registerSchema('RoleRecord', roleRecordSchema);
  registerSchema('RolesListResponse', rolesListResponseSchema);
  registerSchema('PermissionsListResponse', permissionsListResponseSchema);
  registerSchema('UserRolesResponse', userRolesGetResponseSchema);
  registerSchema('RoleAuditEntry', roleAuditEntrySchema);
  registerSchema('AuditPage', auditPageSchema);
  registerSchema('SuccessResponse', successResponseSchema);
  registerSchema('CreateRoleBody', createRoleBodySchema);
  registerSchema('UpdateRoleBody', updateRoleBodySchema);
  registerSchema('SetUserRolesBody', setUserRolesBodySchema);
  registerSchema('MaintenanceResult', maintenanceResultSchema);
}

function registerAuthPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'post',
    path: '/auth/register',
    request: { body: { content: json(registerRequestSchema), required: true } },
    responses: {
      201: { content: json(authSessionSchema), description: 'Session issued' },
      400: ERROR_RESPONSES.badRequest,
      409: ERROR_RESPONSES.conflict,
      429: ERROR_RESPONSES.tooManyRequests,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    summary: 'Register a user',
    tags: ['auth'],
  });

  registry.registerPath({
    method: 'post',
    path: '/auth/login',
    request: { body: { content: json(loginRequestSchema), required: true } },
    responses: {
      200: { content: json(authSessionSchema), description: 'Session issued' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      429: ERROR_RESPONSES.tooManyRequests,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    summary: 'Log in',
    tags: ['auth'],
  });

  registry.registerPath({
    method: 'post',
    path: '/auth/refresh',
    request: { body: { content: json(refreshRequestSchema), required: true } },
    responses: {
      200: { content: json(authSessionSchema), description: 'Session refreshed' },
      401: ERROR_RESPONSES.unauthorized,
      429: ERROR_RESPONSES.tooManyRequests,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    summary: 'Refresh a session',
    tags: ['auth'],
  });

  registry.registerPath({
    method: 'post',
    path: '/auth/logout',
    request: { body: { content: json(logoutBodySchema), required: true } },
    responses: {
      204: { description: 'Session revoked' },
      401: ERROR_RESPONSES.unauthorized,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    security: BEARER_SECURITY,
    summary: 'Log out',
    tags: ['auth'],
  });

  registry.registerPath({
    method: 'post',
    path: '/auth/change-password',
    request: { body: { content: json(changePasswordBodySchema), required: true } },
    responses: {
      204: { description: 'Password changed' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    security: BEARER_SECURITY,
    summary: 'Change the current password',
    tags: ['auth'],
  });

  registry.registerPath({
    method: 'get',
    path: '/auth/me',
    responses: {
      200: { content: json(authIdentitySchema), description: 'Current identity' },
      401: ERROR_RESPONSES.unauthorized,
    },
    security: BEARER_SECURITY,
    summary: 'Read the current identity',
    tags: ['auth'],
  });
}

function registerUserPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/users/search',
    request: { query: searchUsersQuerySchema },
    responses: {
      200: { content: json(usersPageSchema), description: 'Matching users' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'Search users',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'get',
    path: '/users/me',
    responses: {
      200: { content: json(ownProfileSchema), description: 'Own profile' },
      401: ERROR_RESPONSES.unauthorized,
    },
    security: BEARER_SECURITY,
    summary: 'Read the own profile',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'patch',
    path: '/users/me',
    request: { body: { content: json(updateProfileBodySchema), required: true } },
    responses: {
      200: { content: json(ownProfileSchema), description: 'Updated profile' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'Update the own profile',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'patch',
    path: '/users/me/privacy',
    request: { body: { content: json(updatePrivacyBodySchema), required: true } },
    responses: {
      200: { content: json(ownProfileSchema), description: 'Updated privacy settings' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'Update the own privacy settings',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'patch',
    path: '/users/me/identity',
    request: { body: { content: json(changeIdentityBodySchema), required: true } },
    responses: {
      200: { content: json(authSessionSchema), description: 'Updated identity and session' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      409: ERROR_RESPONSES.conflict,
    },
    security: BEARER_SECURITY,
    summary: 'Change email or username',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'get',
    path: '/users/{username}',
    request: { params: pageParams('username') },
    responses: {
      200: { content: json(userProfileSchema), description: 'User profile' },
      401: ERROR_RESPONSES.unauthorized,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Read a user profile',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'get',
    path: '/users/{username}/followers',
    request: { params: pageParams('username'), query: paginationQuerySchema },
    responses: {
      200: { content: json(usersPageSchema), description: 'Followers' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'List followers',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'get',
    path: '/users/{username}/following',
    request: { params: pageParams('username'), query: paginationQuerySchema },
    responses: {
      200: { content: json(usersPageSchema), description: 'Following' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'List followed users',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'post',
    path: '/users/{username}/follow',
    request: { params: pageParams('username') },
    responses: {
      200: { content: json(followStateSchema), description: 'Following' },
      401: ERROR_RESPONSES.unauthorized,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Follow a user',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'delete',
    path: '/users/{username}/follow',
    request: { params: pageParams('username') },
    responses: {
      200: { content: json(followStateSchema), description: 'Not following' },
      401: ERROR_RESPONSES.unauthorized,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Unfollow a user',
    tags: ['users'],
  });

  registry.registerPath({
    method: 'get',
    path: '/users/{username}/posts',
    request: { params: pageParams('username'), query: feedQuerySchema },
    responses: {
      200: { content: json(postViewPageSchema), description: 'User posts' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'List a user posts',
    tags: ['posts'],
  });
}

function registerPostPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'post',
    path: '/posts',
    request: { body: { content: json(createPostBodySchema), required: true } },
    responses: {
      201: { content: json(postViewSchema), description: 'Created post' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    security: BEARER_SECURITY,
    summary: 'Create a post',
    tags: ['posts'],
  });

  registry.registerPath({
    method: 'get',
    path: '/posts/{id}',
    request: { params: uuidParams('id') },
    responses: {
      200: { content: json(postViewSchema), description: 'Post' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Read a post',
    tags: ['posts'],
  });

  registry.registerPath({
    method: 'patch',
    path: '/posts/{id}',
    request: {
      body: { content: json(updatePostBodySchema), required: true },
      params: uuidParams('id'),
    },
    responses: {
      200: { content: json(postViewSchema), description: 'Updated post' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Update a post',
    tags: ['posts'],
  });

  registry.registerPath({
    method: 'delete',
    path: '/posts/{id}',
    request: { params: uuidParams('id') },
    responses: {
      200: { content: json(successResponseSchema), description: 'Post deleted' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Delete a post',
    tags: ['posts'],
  });

  registry.registerPath({
    method: 'get',
    path: '/feed',
    request: { query: feedQuerySchema },
    responses: {
      200: { content: json(postViewPageSchema), description: 'Feed page' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'Read the feed',
    tags: ['posts'],
  });

  registry.registerPath({
    method: 'post',
    path: '/posts/{id}/like',
    request: { params: uuidParams('id') },
    responses: {
      200: { content: json(likeStateSchema), description: 'Liked' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Like a post',
    tags: ['posts'],
  });

  registry.registerPath({
    method: 'delete',
    path: '/posts/{id}/like',
    request: { params: uuidParams('id') },
    responses: {
      200: { content: json(likeStateSchema), description: 'Unliked' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Unlike a post',
    tags: ['posts'],
  });
}

function registerAdminPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/admin/roles',
    responses: {
      200: { content: json(rolesListResponseSchema), description: 'Roles' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'List roles',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'post',
    path: '/admin/roles',
    request: { body: { content: json(createRoleBodySchema), required: true } },
    responses: {
      201: { content: json(successResponseSchema), description: 'Role created' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      409: ERROR_RESPONSES.conflict,
    },
    security: BEARER_SECURITY,
    summary: 'Create a role',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'patch',
    path: '/admin/roles/{roleId}',
    request: {
      body: { content: json(updateRoleBodySchema), required: true },
      params: uuidParams('roleId'),
    },
    responses: {
      200: { content: json(successResponseSchema), description: 'Role updated' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
      409: ERROR_RESPONSES.conflict,
    },
    security: BEARER_SECURITY,
    summary: 'Update a role',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'delete',
    path: '/admin/roles/{roleId}',
    request: { params: uuidParams('roleId') },
    responses: {
      200: { content: json(successResponseSchema), description: 'Role deleted' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
      409: ERROR_RESPONSES.conflict,
    },
    security: BEARER_SECURITY,
    summary: 'Delete a role',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'get',
    path: '/admin/permissions',
    responses: {
      200: { content: json(permissionsListResponseSchema), description: 'Permissions' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'List permissions',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'get',
    path: '/admin/users/{userId}/roles',
    request: { params: uuidParams('userId') },
    responses: {
      200: { content: json(userRolesGetResponseSchema), description: 'User roles' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
    },
    security: BEARER_SECURITY,
    summary: 'Read user roles',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'put',
    path: '/admin/users/{userId}/roles',
    request: {
      body: { content: json(setUserRolesBodySchema), required: true },
      params: uuidParams('userId'),
    },
    responses: {
      200: { content: json(successResponseSchema), description: 'User roles replaced' },
      400: ERROR_RESPONSES.badRequest,
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      404: ERROR_RESPONSES.notFound,
      409: ERROR_RESPONSES.conflict,
    },
    security: BEARER_SECURITY,
    summary: 'Replace user roles',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'get',
    path: '/admin/audit',
    request: { query: auditQuerySchema },
    responses: {
      200: { content: json(auditPageSchema), description: 'Audit page' },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
    },
    security: BEARER_SECURITY,
    summary: 'Read the role audit log',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'post',
    path: '/admin/maintenance/reconcile-follow-counters',
    responses: {
      200: {
        content: json(maintenanceResultSchema),
        description: 'Follow counters reconciled',
      },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    security: BEARER_SECURITY,
    summary: 'Reconcile follow counters',
    tags: ['admin'],
  });

  registry.registerPath({
    method: 'post',
    path: '/admin/maintenance/reconcile-like-counters',
    responses: {
      200: {
        content: json(maintenanceResultSchema),
        description: 'Like counters reconciled',
      },
      401: ERROR_RESPONSES.unauthorized,
      403: ERROR_RESPONSES.forbidden,
      503: ERROR_RESPONSES.serviceUnavailable,
    },
    security: BEARER_SECURITY,
    summary: 'Reconcile like counters',
    tags: ['admin'],
  });
}

export function buildOpenApiDocument(): OpenApiDocument {
  const registry = new OpenAPIRegistry();

  componentDefinitions.length = 0;
  registerComponents();
  registerAuthPaths(registry);
  registerUserPaths(registry);
  registerPostPaths(registry);
  registerAdminPaths(registry);

  const document = new OpenApiGeneratorV31([...componentDefinitions, ...registry.definitions], {
    sortComponents: 'alphabetically',
  }).generateDocument({
    info: {
      description: 'HTTP API of the social-network services',
      title: 'Social Network API',
      version: '1.0.0',
    },
    openapi: '3.1.0',
    servers: [{ url: '/api' }],
    tags: [
      { description: 'Registration, login, refresh and identity', name: 'auth' },
      { description: 'Profiles, privacy, search and follows', name: 'users' },
      { description: 'Posts, feed and likes', name: 'posts' },
      { description: 'Roles, permissions, user roles and audit', name: 'admin' },
    ],
  });

  return document;
}
