import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type GetProfileRequest,
  type ListFollowersRequest,
  type OwnProfile,
  type OwnProfileRequest,
  type RpcResult,
  type SearchUsersRequest,
  type UpdatePrivacyRequest,
  type UpdateProfileRequest,
  type UserProfile,
  type UsersPage,
  UsersPatterns,
} from '@social-network/contracts';
import { ProfilesService } from './profiles.service';

@Controller()
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @MessagePattern(UsersPatterns.ProfileGet)
  getProfile(input: GetProfileRequest): Promise<RpcResult<UserProfile>> {
    return this.profiles.getProfile(input);
  }

  @MessagePattern(UsersPatterns.ProfileMe)
  me(input: OwnProfileRequest): Promise<RpcResult<OwnProfile>> {
    return this.profiles.me(input);
  }

  @MessagePattern(UsersPatterns.ProfileUpdate)
  update(input: UpdateProfileRequest): Promise<RpcResult<OwnProfile>> {
    return this.profiles.update(input);
  }

  @MessagePattern(UsersPatterns.PrivacyUpdate)
  updatePrivacy(input: UpdatePrivacyRequest): Promise<RpcResult<OwnProfile>> {
    return this.profiles.updatePrivacy(input);
  }

  @MessagePattern(UsersPatterns.FollowersList)
  followers(input: ListFollowersRequest): Promise<RpcResult<UsersPage>> {
    return this.profiles.followers(input);
  }

  @MessagePattern(UsersPatterns.FollowingList)
  following(input: ListFollowersRequest): Promise<RpcResult<UsersPage>> {
    return this.profiles.following(input);
  }

  @MessagePattern(UsersPatterns.Search)
  search(input: SearchUsersRequest): Promise<RpcResult<UsersPage>> {
    return this.profiles.search(input);
  }
}
