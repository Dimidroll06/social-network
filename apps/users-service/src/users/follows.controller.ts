import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type FollowState,
  type FollowUserRequest,
  type RpcResult,
  UsersPatterns,
} from '@social-network/contracts';
import { FollowsService } from './follows.service';

@Controller()
export class FollowsController {
  constructor(private readonly follows: FollowsService) {}

  @MessagePattern(UsersPatterns.Follow)
  follow(input: FollowUserRequest): Promise<RpcResult<FollowState>> {
    return this.follows.follow(input);
  }

  @MessagePattern(UsersPatterns.Unfollow)
  unfollow(input: FollowUserRequest): Promise<RpcResult<FollowState>> {
    return this.follows.unfollow(input);
  }
}
