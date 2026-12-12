/* eslint-disable jest/no-conditional-in-test, typescript/no-unsafe-assignment */
import { buildOpenApiDocument } from './openapi';

describe('buildOpenApiDocument', () => {
  const document = buildOpenApiDocument();

  it('builds a 3.1 document with the expected metadata', () => {
    expect.hasAssertions();

    expect(document.openapi).toBe('3.1.0');
    expect(document.info.title).toBe('Social Network API');
  });

  it('registers the main component schemas', () => {
    expect.hasAssertions();

    expect(Object.keys(document.components?.schemas ?? {})).toStrictEqual(
      expect.arrayContaining([
        'ApiError',
        'AuthSession',
        'OwnProfile',
        'PostView',
        'PostViewPage',
        'RoleRecord',
        'UserProfile',
        'UserSummary',
      ]),
    );
  });

  it('registers the auth, users, posts and admin paths', () => {
    expect.hasAssertions();

    const paths = Object.keys(document.paths ?? {});

    expect(paths).toStrictEqual(
      expect.arrayContaining([
        '/auth/login',
        '/auth/register',
        '/feed',
        '/posts',
        '/posts/{id}',
        '/posts/{id}/like',
        '/users/me/privacy',
        '/users/{username}/posts',
        '/admin/roles',
        '/admin/roles/{roleId}',
        '/admin/users/{userId}/roles',
        '/admin/audit',
        '/admin/maintenance/reconcile-follow-counters',
        '/admin/maintenance/reconcile-like-counters',
      ]),
    );
  });

  it('references the shared error schema from the error responses', () => {
    expect.hasAssertions();

    const response = document.paths?.['/posts']?.post?.responses?.['400'];

    expect(response).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/ApiError' },
        },
      },
    });
  });

  it('registers the bearer security scheme', () => {
    expect.hasAssertions();

    expect(document.components?.securitySchemes?.bearerAuth).toStrictEqual({
      bearerFormat: 'JWT',
      scheme: 'bearer',
      type: 'http',
    });
  });

  it('marks protected paths as bearer-authenticated', () => {
    expect.hasAssertions();

    expect(document.paths?.['/feed']?.get?.security).toStrictEqual([{ bearerAuth: [] }]);
  });
});
