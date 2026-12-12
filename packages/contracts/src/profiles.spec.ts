/* eslint-disable eslint/id-length, eslint/no-magic-numbers, unicorn/no-null */
import {
  changeIdentityRequestSchema,
  paginationQuerySchema,
  searchUsersQuerySchema,
  updatePrivacyRequestSchema,
  updateProfileRequestSchema,
  userProfileSchema,
  usersContract,
  UsersPatterns,
} from './index.js';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const sessionId = '019a8f5c-0000-7000-8000-000000000002';
const tokenId = '019a8f5c-0000-7000-8000-000000000003';
const timestamp = new Date('2026-12-07T00:00:00.000Z').toISOString();

const auth = {
  principal: {
    permissions: ['profile:read'],
    roles: ['user'],
    sessionId,
    tokenId,
    userId,
  },
};

const profile = {
  bio: 'Backend and SRE',
  birthday: '1995-05-20',
  canViewFollowLists: true,
  canViewPosts: true,
  createdAt: timestamp,
  displayName: 'Alice',
  followersCount: 3,
  followingCount: 5,
  id: userId,
  isFollowing: false,
  isPrivate: false,
  isSelf: true,
  relationship: 'self',
  username: 'alice',
};

describe('profile schemas', () => {
  it('accepts a valid profile', () => {
    expect.hasAssertions();

    expect(userProfileSchema.parse(profile)).toStrictEqual(profile);
  });

  it('rejects a profile with a negative counter', () => {
    expect.hasAssertions();

    expect(userProfileSchema.safeParse({ ...profile, followersCount: -1 }).success).toBe(false);
  });

  it('rejects an update without profile fields', () => {
    expect.hasAssertions();

    expect(updateProfileRequestSchema.safeParse({ auth }).success).toBe(false);
  });

  it('accepts clearing a profile field with null', () => {
    expect.hasAssertions();

    expect(updateProfileRequestSchema.parse({ auth, bio: null })).toStrictEqual({
      auth,
      bio: null,
    });
  });

  it('accepts a birthday between 13 and 120 years old', () => {
    expect.hasAssertions();

    const birthday = new Date();

    birthday.setUTCFullYear(birthday.getUTCFullYear() - 30);

    expect(
      updateProfileRequestSchema.parse({
        auth,
        birthday: birthday.toISOString().slice(0, 10),
      }),
    ).toMatchObject({ birthday: birthday.toISOString().slice(0, 10) });
  });

  it('rejects a birthday in the future', () => {
    expect.hasAssertions();

    const birthday = new Date();

    birthday.setUTCFullYear(birthday.getUTCFullYear() + 1);

    expect(
      updateProfileRequestSchema.safeParse({
        auth,
        birthday: birthday.toISOString().slice(0, 10),
      }).success,
    ).toBe(false);
  });

  it('rejects an identity change without new identity fields', () => {
    expect.hasAssertions();

    expect(
      changeIdentityRequestSchema.safeParse({ auth, currentPassword: 'password' }).success,
    ).toBe(false);
  });

  it('accepts an identity change with one field', () => {
    expect.hasAssertions();

    expect(
      changeIdentityRequestSchema.parse({
        auth,
        currentPassword: 'password',
        username: 'alice_new',
      }),
    ).toMatchObject({ username: 'alice_new' });
  });

  it('parses pagination defaults and rejects an oversized page', () => {
    expect.hasAssertions();

    expect(paginationQuerySchema.parse({})).toStrictEqual({ limit: 20 });
    expect(searchUsersQuerySchema.safeParse({ limit: 51, q: 'ali' }).success).toBe(false);
  });

  it('accepts a privacy update with one field', () => {
    expect.hasAssertions();

    expect(updatePrivacyRequestSchema.parse({ auth, birthdayVisibility: 'friends' })).toStrictEqual(
      { auth, birthdayVisibility: 'friends' },
    );
  });

  it('rejects an empty privacy update and an unknown audience', () => {
    expect.hasAssertions();

    expect(updatePrivacyRequestSchema.safeParse({ auth }).success).toBe(false);
    expect(updatePrivacyRequestSchema.safeParse({ auth, bioVisibility: 'all' }).success).toBe(
      false,
    );
  });

  it('parses profile responses from the users service', () => {
    expect.hasAssertions();

    const response = { data: profile, ok: true };

    expect(usersContract[UsersPatterns.ProfileGet].response.parse(response)).toStrictEqual(
      response,
    );
  });
});
