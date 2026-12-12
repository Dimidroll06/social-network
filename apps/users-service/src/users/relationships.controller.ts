import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type CanViewContentRequest,
  type CanViewContentResponse,
  type FeedSourcesRequest,
  type FeedSourcesResponse,
  type RpcResult,
  UsersPatterns,
  type UserSummariesRequest,
  type UserSummariesResponse,
} from '@social-network/contracts';
import { RelationshipsService } from './relationships.service';

@Controller()
export class RelationshipsController {
  constructor(private readonly relationships: RelationshipsService) {}

  @MessagePattern(UsersPatterns.Summaries)
  summaries(input: UserSummariesRequest): Promise<RpcResult<UserSummariesResponse>> {
    return this.relationships.summaries(input);
  }

  @MessagePattern(UsersPatterns.FeedSources)
  feedSources(input: FeedSourcesRequest): Promise<RpcResult<FeedSourcesResponse>> {
    return this.relationships.feedSources(input);
  }

  @MessagePattern(UsersPatterns.CanViewContent)
  canViewContent(input: CanViewContentRequest): Promise<RpcResult<CanViewContentResponse>> {
    return this.relationships.canViewContent(input);
  }
}
