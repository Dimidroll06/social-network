import { z } from 'zod';
import {
  type AuthSession,
  authSessionSchema,
  type ChangePasswordRequest,
  changePasswordRequestSchema,
  type LoginRequest,
  loginRequestSchema,
  type PublicUser,
  publicUserSchema,
  type RegisterRequest,
  registerRequestSchema,
  type RpcResult,
  rpcResultSchema,
  type SuccessResponse,
  successResponseSchema,
} from './auth.js';
import {
  type ContractMap,
  QUEUES,
  type RpcMessage,
  type ServicePingRequest,
  servicePingRequestSchema,
  type ServicePingResponse,
  servicePingResponseSchemaFor,
  type ServiceReadinessResponse,
  serviceReadinessResponseSchemaFor,
} from './common.js';
import {
  type ChangeIdentityRequest,
  changeIdentityRequestSchema,
  type FollowState,
  followStateSchema,
  type FollowUserRequest,
  followUserRequestSchema,
  type GetProfileRequest,
  getProfileRequestSchema,
  type ListFollowersRequest,
  listFollowersRequestSchema,
  type OwnProfile,
  type OwnProfileRequest,
  ownProfileRequestSchema,
  ownProfileSchema,
  type SearchUsersRequest,
  searchUsersRequestSchema,
  type UpdateProfileRequest,
  updateProfileRequestSchema,
  type UserProfile,
  userProfileSchema,
  type UsersPage,
  usersPageSchema,
} from './profiles.js';

/** Nest DI token for the users-service client. */
export const USERS_SERVICE = QUEUES.users;

export const findUserByIdRequestSchema = z.strictObject({
  id: z.uuid(),
});

export type FindUserByIdRequest = z.infer<typeof findUserByIdRequestSchema>;

export const UsersPatterns = {
  ChangePassword: 'users.changePassword',
  Follow: 'users.follow',
  FollowersList: 'users.followers.list',
  FollowingList: 'users.following.list',
  IdentityChange: 'users.identity.change',
  IdentityFindById: 'users.identity.findById',
  Login: 'users.login',
  Ping: 'users.ping',
  ProfileGet: 'users.profile.get',
  ProfileMe: 'users.profile.me',
  ProfileUpdate: 'users.profile.update',
  Readiness: 'users.readiness',
  Register: 'users.register',
  Search: 'users.search',
  Unfollow: 'users.unfollow',
} as const;

export type UsersPattern = (typeof UsersPatterns)[keyof typeof UsersPatterns];

export interface UsersMessages {
  [UsersPatterns.Register]: RpcMessage<RegisterRequest, RpcResult<AuthSession>>;
  [UsersPatterns.Login]: RpcMessage<LoginRequest, RpcResult<AuthSession>>;
  [UsersPatterns.ChangePassword]: RpcMessage<ChangePasswordRequest, RpcResult<SuccessResponse>>;
  [UsersPatterns.IdentityChange]: RpcMessage<ChangeIdentityRequest, RpcResult<AuthSession>>;
  [UsersPatterns.IdentityFindById]: RpcMessage<FindUserByIdRequest, RpcResult<PublicUser>>;
  [UsersPatterns.ProfileGet]: RpcMessage<GetProfileRequest, RpcResult<UserProfile>>;
  [UsersPatterns.ProfileMe]: RpcMessage<OwnProfileRequest, RpcResult<OwnProfile>>;
  [UsersPatterns.ProfileUpdate]: RpcMessage<UpdateProfileRequest, RpcResult<OwnProfile>>;
  [UsersPatterns.Follow]: RpcMessage<FollowUserRequest, RpcResult<FollowState>>;
  [UsersPatterns.Unfollow]: RpcMessage<FollowUserRequest, RpcResult<FollowState>>;
  [UsersPatterns.FollowersList]: RpcMessage<ListFollowersRequest, RpcResult<UsersPage>>;
  [UsersPatterns.FollowingList]: RpcMessage<ListFollowersRequest, RpcResult<UsersPage>>;
  [UsersPatterns.Search]: RpcMessage<SearchUsersRequest, RpcResult<UsersPage>>;
  [UsersPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [UsersPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
}

export const usersContract = {
  [UsersPatterns.Register]: {
    request: registerRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [UsersPatterns.Login]: {
    request: loginRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [UsersPatterns.ChangePassword]: {
    request: changePasswordRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [UsersPatterns.IdentityChange]: {
    request: changeIdentityRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [UsersPatterns.IdentityFindById]: {
    request: findUserByIdRequestSchema,
    response: rpcResultSchema(publicUserSchema),
  },
  [UsersPatterns.ProfileGet]: {
    request: getProfileRequestSchema,
    response: rpcResultSchema(userProfileSchema),
  },
  [UsersPatterns.ProfileMe]: {
    request: ownProfileRequestSchema,
    response: rpcResultSchema(ownProfileSchema),
  },
  [UsersPatterns.ProfileUpdate]: {
    request: updateProfileRequestSchema,
    response: rpcResultSchema(ownProfileSchema),
  },
  [UsersPatterns.Follow]: {
    request: followUserRequestSchema,
    response: rpcResultSchema(followStateSchema),
  },
  [UsersPatterns.Unfollow]: {
    request: followUserRequestSchema,
    response: rpcResultSchema(followStateSchema),
  },
  [UsersPatterns.FollowersList]: {
    request: listFollowersRequestSchema,
    response: rpcResultSchema(usersPageSchema),
  },
  [UsersPatterns.FollowingList]: {
    request: listFollowersRequestSchema,
    response: rpcResultSchema(usersPageSchema),
  },
  [UsersPatterns.Search]: {
    request: searchUsersRequestSchema,
    response: rpcResultSchema(usersPageSchema),
  },
  [UsersPatterns.Ping]: {
    request: servicePingRequestSchema,
    response: servicePingResponseSchemaFor(QUEUES.users),
  },
  [UsersPatterns.Readiness]: {
    request: servicePingRequestSchema,
    response: serviceReadinessResponseSchemaFor(QUEUES.users),
  },
} as const satisfies ContractMap<UsersMessages>;
