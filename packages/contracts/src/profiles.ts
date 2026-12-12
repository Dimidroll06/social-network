/* eslint-disable eslint/exports-last, eslint/id-length, eslint/no-magic-numbers */
import { z } from 'zod';
import {
  authContextSchema,
  bioSchema,
  birthdaySchema,
  displayNameSchema,
  usernameSchema,
} from './auth.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_USERNAME_LENGTH = 64;
const MAX_SEARCH_QUERY_LENGTH = 64;
const MAX_SUMMARY_IDS = 100;

export const AUDIENCES = ['everyone', 'friends', 'nobody'] as const;

export const audienceSchema = z.enum(AUDIENCES);

export type Audience = z.infer<typeof audienceSchema>;

export const usernameParamSchema = z.string().trim().min(1).max(MAX_USERNAME_LENGTH);

export const paginationQuerySchema = z.strictObject({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const searchUsersQuerySchema = z.strictObject({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  q: z.string().trim().min(1).max(MAX_SEARCH_QUERY_LENGTH),
});

export const profileRelationshipSchema = z.enum([
  'self',
  'friend',
  'follower',
  'following',
  'none',
]);

export type ProfileRelationship = z.infer<typeof profileRelationshipSchema>;

export const privacySettingsSchema = z.strictObject({
  bioVisibility: audienceSchema,
  birthdayVisibility: audienceSchema,
  displayNameVisibility: audienceSchema,
  followListsVisibility: audienceSchema,
  isPrivate: z.boolean(),
});

export type PrivacySettings = z.infer<typeof privacySettingsSchema>;

export const userSummarySchema = z.strictObject({
  displayName: z.string().min(1).max(50).nullable(),
  id: z.uuid(),
  isFollowing: z.boolean(),
  isPrivate: z.boolean(),
  username: z.string().min(1).max(MAX_USERNAME_LENGTH),
});

export const userProfileSchema = userSummarySchema.extend({
  bio: z.string().max(160).nullable(),
  birthday: z.iso.date().nullable(),
  canViewFollowLists: z.boolean(),
  canViewPosts: z.boolean(),
  createdAt: z.iso.datetime(),
  followersCount: z.number().int().nonnegative().nullable(),
  followingCount: z.number().int().nonnegative().nullable(),
  isSelf: z.boolean(),
  relationship: profileRelationshipSchema,
});

export const ownProfileSchema = userProfileSchema.extend({
  email: z.email(),
  privacy: privacySettingsSchema,
});

export const followStateSchema = z.strictObject({
  followersCount: z.number().int().nonnegative(),
  following: z.boolean(),
});

export const usersPageSchema = z.strictObject({
  items: z.array(userSummarySchema),
  nextCursor: z.string().min(1).nullable(),
});

export const getProfileRequestSchema = z.strictObject({
  auth: authContextSchema,
  username: z.string().trim().min(1).max(MAX_USERNAME_LENGTH),
});

export const ownProfileRequestSchema = z.strictObject({
  auth: authContextSchema,
});

const updateProfileShape = {
  bio: bioSchema.nullable().optional(),
  birthday: birthdaySchema.nullable().optional(),
  displayName: displayNameSchema.nullable().optional(),
};

function hasProfileField(input: {
  bio?: string | null;
  birthday?: string | null;
  displayName?: string | null;
}): boolean {
  return input.bio !== undefined || input.birthday !== undefined || input.displayName !== undefined;
}

export const updateProfileBodySchema = z
  .strictObject(updateProfileShape)
  .refine(hasProfileField, { message: 'At least one profile field is required' });

export const updateProfileRequestSchema = z
  .strictObject({
    auth: authContextSchema,
    ...updateProfileShape,
  })
  .refine(hasProfileField, { message: 'At least one profile field is required' });

const changeIdentityShape = {
  currentPassword: z.string().min(1).max(128),
  email: z.email().optional(),
  username: usernameSchema.optional(),
};

function hasIdentityField(input: { email?: string; username?: string }): boolean {
  return input.email !== undefined || input.username !== undefined;
}

export const changeIdentityBodySchema = z
  .strictObject(changeIdentityShape)
  .refine(hasIdentityField, { message: 'At least one identity field is required' });

export const changeIdentityRequestSchema = z
  .strictObject({
    auth: authContextSchema,
    ...changeIdentityShape,
  })
  .refine(hasIdentityField, { message: 'At least one identity field is required' });

const privacyShape = {
  bioVisibility: audienceSchema.optional(),
  birthdayVisibility: audienceSchema.optional(),
  displayNameVisibility: audienceSchema.optional(),
  followListsVisibility: audienceSchema.optional(),
  isPrivate: z.boolean().optional(),
};

function hasPrivacyField(input: {
  bioVisibility?: string;
  birthdayVisibility?: string;
  displayNameVisibility?: string;
  followListsVisibility?: string;
  isPrivate?: boolean;
}): boolean {
  return (
    input.bioVisibility !== undefined ||
    input.birthdayVisibility !== undefined ||
    input.displayNameVisibility !== undefined ||
    input.followListsVisibility !== undefined ||
    input.isPrivate !== undefined
  );
}

export const updatePrivacyBodySchema = z
  .strictObject(privacyShape)
  .refine(hasPrivacyField, { message: 'At least one privacy field is required' });

export const updatePrivacyRequestSchema = z
  .strictObject({
    auth: authContextSchema,
    ...privacyShape,
  })
  .refine(hasPrivacyField, { message: 'At least one privacy field is required' });

export const followUserRequestSchema = z.strictObject({
  auth: authContextSchema,
  username: z.string().trim().min(1).max(MAX_USERNAME_LENGTH),
});

export const listFollowersRequestSchema = z.strictObject({
  auth: authContextSchema,
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  username: z.string().trim().min(1).max(MAX_USERNAME_LENGTH),
});

export const searchUsersRequestSchema = z.strictObject({
  auth: authContextSchema,
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  q: z.string().trim().min(1).max(MAX_SEARCH_QUERY_LENGTH),
});

export const userSummariesRequestSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(MAX_SUMMARY_IDS),
  viewerId: z.uuid(),
});

export const userSummariesResponseSchema = z.strictObject({
  items: z.array(userSummarySchema),
});

export const feedSourcesRequestSchema = z.strictObject({
  viewerId: z.uuid(),
});

export const feedSourcesResponseSchema = z.strictObject({
  userIds: z.array(z.uuid()),
});

export const canViewContentRequestSchema = z.strictObject({
  targetId: z.uuid(),
  viewerId: z.uuid(),
});

export const canViewContentResponseSchema = z.strictObject({
  allowed: z.boolean(),
  relationship: profileRelationshipSchema,
});

export const reconcileCountersRequestSchema = z.strictObject({
  auth: authContextSchema,
});

export const reconcileCountersResponseSchema = z.strictObject({
  usersUpdated: z.number().int().nonnegative(),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type SearchUsersQuery = z.infer<typeof searchUsersQuerySchema>;
export type UserSummary = z.infer<typeof userSummarySchema>;
export type UserProfile = z.infer<typeof userProfileSchema>;
export type OwnProfile = z.infer<typeof ownProfileSchema>;
export type FollowState = z.infer<typeof followStateSchema>;
export type UsersPage = z.infer<typeof usersPageSchema>;
export type GetProfileRequest = z.infer<typeof getProfileRequestSchema>;
export type OwnProfileRequest = z.infer<typeof ownProfileRequestSchema>;
export type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
export type ChangeIdentityBody = z.infer<typeof changeIdentityBodySchema>;
export type ChangeIdentityRequest = z.infer<typeof changeIdentityRequestSchema>;
export type UpdatePrivacyBody = z.infer<typeof updatePrivacyBodySchema>;
export type UpdatePrivacyRequest = z.infer<typeof updatePrivacyRequestSchema>;
export type FollowUserRequest = z.infer<typeof followUserRequestSchema>;
export type ListFollowersRequest = z.infer<typeof listFollowersRequestSchema>;
export type SearchUsersRequest = z.infer<typeof searchUsersRequestSchema>;
export type UserSummariesRequest = z.infer<typeof userSummariesRequestSchema>;
export type UserSummariesResponse = z.infer<typeof userSummariesResponseSchema>;
export type FeedSourcesRequest = z.infer<typeof feedSourcesRequestSchema>;
export type FeedSourcesResponse = z.infer<typeof feedSourcesResponseSchema>;
export type CanViewContentRequest = z.infer<typeof canViewContentRequestSchema>;
export type CanViewContentResponse = z.infer<typeof canViewContentResponseSchema>;
export type ReconcileCountersRequest = z.infer<typeof reconcileCountersRequestSchema>;
export type ReconcileCountersResponse = z.infer<typeof reconcileCountersResponseSchema>;
