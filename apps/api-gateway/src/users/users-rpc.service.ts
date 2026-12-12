import { Inject, Injectable } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type AuthSession,
  type ChangeIdentityRequest,
  type FollowState,
  type FollowUserRequest,
  type GetProfileRequest,
  type ListFollowersRequest,
  type OwnProfile,
  type OwnProfileRequest,
  QUEUES,
  type SearchUsersRequest,
  type UpdatePrivacyRequest,
  type UpdateProfileRequest,
  type UserProfile,
  USERS_SERVICE,
  type UsersPage,
  UsersPatterns,
  type UserSummariesRequest,
  type UserSummariesResponse,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';
import { callRpc } from '../common/rpc-call';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class UsersRpcService {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(USERS_SERVICE) client: ClientProxy) {
    this.rpc = new ResilientRpcClient(client, {
      serviceName: QUEUES.users,
      timeoutMs: RPC_TIMEOUT_MS,
    });
  }

  getProfile(input: GetProfileRequest): Promise<UserProfile> {
    return callRpc<UserProfile>(this.rpc, QUEUES.users, UsersPatterns.ProfileGet, input);
  }

  me(input: OwnProfileRequest): Promise<OwnProfile> {
    return callRpc<OwnProfile>(this.rpc, QUEUES.users, UsersPatterns.ProfileMe, input);
  }

  updateProfile(input: UpdateProfileRequest): Promise<OwnProfile> {
    return callRpc<OwnProfile>(this.rpc, QUEUES.users, UsersPatterns.ProfileUpdate, input);
  }

  updatePrivacy(input: UpdatePrivacyRequest): Promise<OwnProfile> {
    return callRpc<OwnProfile>(this.rpc, QUEUES.users, UsersPatterns.PrivacyUpdate, input);
  }

  changeIdentity(input: ChangeIdentityRequest): Promise<AuthSession> {
    return callRpc<AuthSession>(this.rpc, QUEUES.users, UsersPatterns.IdentityChange, input);
  }

  follow(input: FollowUserRequest): Promise<FollowState> {
    return callRpc<FollowState>(this.rpc, QUEUES.users, UsersPatterns.Follow, input);
  }

  unfollow(input: FollowUserRequest): Promise<FollowState> {
    return callRpc<FollowState>(this.rpc, QUEUES.users, UsersPatterns.Unfollow, input);
  }

  followers(input: ListFollowersRequest): Promise<UsersPage> {
    return callRpc<UsersPage>(this.rpc, QUEUES.users, UsersPatterns.FollowersList, input);
  }

  following(input: ListFollowersRequest): Promise<UsersPage> {
    return callRpc<UsersPage>(this.rpc, QUEUES.users, UsersPatterns.FollowingList, input);
  }

  search(input: SearchUsersRequest): Promise<UsersPage> {
    return callRpc<UsersPage>(this.rpc, QUEUES.users, UsersPatterns.Search, input);
  }

  summaries(input: UserSummariesRequest): Promise<UserSummariesResponse> {
    return callRpc<UserSummariesResponse>(this.rpc, QUEUES.users, UsersPatterns.Summaries, input);
  }
}
