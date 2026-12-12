/* eslint-disable unicorn/no-null */
import {
  auditPageSchema,
  createRoleRequestSchema,
  roleRecordSchema,
  updateRoleRequestSchema,
  userRolesSetRequestSchema,
} from './index.js';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const roleId = '019a8f5c-0000-7000-8000-000000000102';
const timestamp = '2026-12-12T00:00:00.000Z';

const auth = {
  principal: {
    permissions: ['admin:manage'],
    roles: ['admin'],
    sessionId: '019a8f5c-0000-7000-8000-000000000002',
    tokenId: '019a8f5c-0000-7000-8000-000000000003',
    userId,
  },
};

describe('auth administration schemas', () => {
  it('accepts a role record with permissions', () => {
    expect.hasAssertions();

    const role = {
      code: 'moderator',
      createdAt: timestamp,
      description: 'Moderates content',
      id: roleId,
      isSystem: false,
      name: 'Moderator',
      permissions: ['post:delete'],
      updatedAt: timestamp,
    };

    expect(roleRecordSchema.parse(role)).toStrictEqual(role);
  });

  it('accepts a role create request and rejects an empty code', () => {
    expect.hasAssertions();

    expect(
      createRoleRequestSchema.safeParse({
        auth,
        code: 'moderator',
        name: 'Moderator',
        permissions: ['post:delete'],
      }).success,
    ).toBe(true);
    expect(
      createRoleRequestSchema.safeParse({
        auth,
        code: '',
        name: 'Moderator',
        permissions: [],
      }).success,
    ).toBe(false);
  });

  it('rejects an update without fields', () => {
    expect.hasAssertions();

    expect(updateRoleRequestSchema.safeParse({ auth, roleId }).success).toBe(false);
    expect(updateRoleRequestSchema.safeParse({ auth, name: 'Moderator', roleId }).success).toBe(
      true,
    );
  });

  it('accepts replacing user roles with an empty list', () => {
    expect.hasAssertions();

    expect(userRolesSetRequestSchema.parse({ auth, roleCodes: [], userId })).toStrictEqual({
      auth,
      roleCodes: [],
      userId,
    });
  });

  it('parses an audit page', () => {
    expect.hasAssertions();

    const page = {
      items: [
        {
          action: 'role.update',
          actorId: userId,
          after: { name: 'Moderator' },
          before: { name: 'Mod' },
          createdAt: timestamp,
          id: '019a8f5c-0000-7000-8000-000000000030',
          targetId: roleId,
          targetType: 'role',
        },
      ],
      nextCursor: null,
    };

    expect(auditPageSchema.parse(page)).toStrictEqual(page);
  });
});
