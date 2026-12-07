/* eslint-disable eslint/init-declarations */
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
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
  type RpcResult,
  type SearchUsersRequest,
  type UpdateProfileRequest,
  type UserProfile,
  USERS_SERVICE,
  type UsersPage,
  UsersPatterns,
} from '@social-network/contracts';
import { firstValueFrom, timeout } from 'rxjs';
import { toHttpException } from '../common/rpc-error.mapper';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class UsersRpcService {
  constructor(@Inject(USERS_SERVICE) private readonly users: ClientProxy) {}

  getProfile(input: GetProfileRequest): Promise<UserProfile> {
    return this.call<UserProfile>(UsersPatterns.ProfileGet, input);
  }

  me(input: OwnProfileRequest): Promise<OwnProfile> {
    return this.call<OwnProfile>(UsersPatterns.ProfileMe, input);
  }

  updateProfile(input: UpdateProfileRequest): Promise<OwnProfile> {
    return this.call<OwnProfile>(UsersPatterns.ProfileUpdate, input);
  }

  changeIdentity(input: ChangeIdentityRequest): Promise<AuthSession> {
    return this.call<AuthSession>(UsersPatterns.IdentityChange, input);
  }

  follow(input: FollowUserRequest): Promise<FollowState> {
    return this.call<FollowState>(UsersPatterns.Follow, input);
  }

  unfollow(input: FollowUserRequest): Promise<FollowState> {
    return this.call<FollowState>(UsersPatterns.Unfollow, input);
  }

  followers(input: ListFollowersRequest): Promise<UsersPage> {
    return this.call<UsersPage>(UsersPatterns.FollowersList, input);
  }

  following(input: ListFollowersRequest): Promise<UsersPage> {
    return this.call<UsersPage>(UsersPatterns.FollowingList, input);
  }

  search(input: SearchUsersRequest): Promise<UsersPage> {
    return this.call<UsersPage>(UsersPatterns.Search, input);
  }

  private async call<TResult>(pattern: string, input: unknown): Promise<TResult> {
    let result: RpcResult<TResult>;

    try {
      result = await firstValueFrom(
        this.users.send<RpcResult<TResult>>(pattern, input).pipe(timeout(RPC_TIMEOUT_MS)),
      );
    } catch {
      throw new ServiceUnavailableException({
        code: 'service_unavailable',
        message: 'users-service is unavailable',
      });
    }

    if (!result.ok) {
      throw toHttpException(result.error);
    }

    return result.data;
  }
}
