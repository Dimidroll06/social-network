/* eslint-disable typescript/unbound-method, unicorn/no-null */
import type { FollowsRepository } from './follows.repository';
import { RelationshipsService } from './relationships.service';
import type { UserRecord, UsersRepository } from './users.repository';

const now = new Date('2026-12-12T00:00:00.000Z');
const viewerId = '019a8f5c-0000-7000-8000-000000000001';
const publicId = '019a8f5c-0000-7000-8000-000000000002';
const privateId = '019a8f5c-0000-7000-8000-000000000003';
const missingId = '019a8f5c-0000-7000-8000-000000000004';

function user(overrides: Partial<UserRecord>): UserRecord {
  return {
    bio: null,
    bioVisibility: 'everyone',
    birthday: null,
    birthdayVisibility: 'friends',
    createdAt: now,
    displayName: 'Alice',
    displayNameVisibility: 'everyone',
    email: 'alice@example.com',
    followListsVisibility: 'everyone',
    followersCount: 0,
    followingCount: 0,
    id: publicId,
    isPrivate: false,
    passwordHash: 'password-hash',
    updatedAt: now,
    username: 'alice',
    usernameLower: 'alice',
    ...overrides,
  };
}

function createHarness(): {
  follows: jest.Mocked<FollowsRepository>;
  service: RelationshipsService;
  users: jest.Mocked<UsersRepository>;
} {
  const users = {
    findById: jest.fn(),
    findByIds: jest.fn(),
  } as unknown as jest.Mocked<UsersRepository>;
  const follows = {
    feedSources: jest.fn(),
    relationship: jest.fn(),
    relationships: jest.fn(),
  } as unknown as jest.Mocked<FollowsRepository>;

  return { follows, service: new RelationshipsService(users, follows), users };
}

describe('RelationshipsService', () => {
  describe('summaries', () => {
    it('applies per-viewer visibility and omits missing users', async () => {
      expect.hasAssertions();

      const { follows, service, users } = createHarness();
      users.findByIds.mockResolvedValue([
        user({ displayName: 'Public', id: publicId, username: 'public' }),
        user({
          displayName: 'Private',
          id: privateId,
          isPrivate: true,
          username: 'private',
        }),
      ]);
      follows.relationships.mockResolvedValue(
        new Map([
          [publicId, 'follower'],
          [privateId, 'none'],
        ]),
      );

      const result = await service.summaries({
        ids: [publicId, privateId, missingId],
        viewerId,
      });

      expect(users.findByIds).toHaveBeenCalledWith([publicId, privateId, missingId]);
      expect(follows.relationships).toHaveBeenCalledWith(viewerId, [
        publicId,
        privateId,
        missingId,
      ]);
      expect(result).toStrictEqual({
        data: {
          items: [
            {
              displayName: 'Public',
              id: publicId,
              isFollowing: true,
              isPrivate: false,
              username: 'public',
            },
            {
              displayName: null,
              id: privateId,
              isFollowing: false,
              isPrivate: true,
              username: 'private',
            },
          ],
        },
        ok: true,
      });
    });
  });

  describe('feedSources', () => {
    it('returns the repository result', async () => {
      expect.hasAssertions();

      const { follows, service } = createHarness();
      follows.feedSources.mockResolvedValue([publicId, privateId]);

      await expect(service.feedSources({ viewerId })).resolves.toStrictEqual({
        data: { userIds: [publicId, privateId] },
        ok: true,
      });
    });
  });

  describe('canViewContent', () => {
    it('allows the viewer to see their own posts', async () => {
      expect.hasAssertions();

      const { follows, service, users } = createHarness();
      users.findById.mockResolvedValue(user({ id: viewerId, isPrivate: true }));
      follows.relationship.mockResolvedValue('self');

      await expect(service.canViewContent({ targetId: viewerId, viewerId })).resolves.toStrictEqual(
        {
          data: { allowed: true, relationship: 'self' },
          ok: true,
        },
      );
    });

    it('rejects a private account for a non-friend', async () => {
      expect.hasAssertions();

      const { follows, service, users } = createHarness();
      users.findById.mockResolvedValue(user({ id: privateId, isPrivate: true }));
      follows.relationship.mockResolvedValue('follower');

      await expect(
        service.canViewContent({ targetId: privateId, viewerId }),
      ).resolves.toStrictEqual({
        data: { allowed: false, relationship: 'follower' },
        ok: true,
      });
    });

    it('allows a public account for any viewer', async () => {
      expect.hasAssertions();

      const { follows, service, users } = createHarness();
      users.findById.mockResolvedValue(user({ id: publicId }));
      follows.relationship.mockResolvedValue('none');

      await expect(service.canViewContent({ targetId: publicId, viewerId })).resolves.toStrictEqual(
        {
          data: { allowed: true, relationship: 'none' },
          ok: true,
        },
      );
    });

    it('returns not_found for a missing target', async () => {
      expect.hasAssertions();

      const { service, users } = createHarness();
      users.findById.mockResolvedValue(null);

      await expect(
        service.canViewContent({ targetId: missingId, viewerId }),
      ).resolves.toMatchObject({ error: { code: 'users.not_found' }, ok: false });
    });
  });
});
