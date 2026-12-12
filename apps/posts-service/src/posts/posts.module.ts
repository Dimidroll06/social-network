import { Module } from '@nestjs/common';
import { AuthRpcClient } from './auth-rpc.client';
import { OutboxRelayService } from './outbox-relay.service';
import { PostEventsConsumer } from './post-events.consumer';
import { PostsActionsController } from './posts-actions.controller';
import { PostsRepository } from './posts.repository';
import { PostsService } from './posts.service';
import { UsersRpcClient } from './users-rpc.client';

@Module({
  controllers: [PostEventsConsumer, PostsActionsController],
  providers: [AuthRpcClient, OutboxRelayService, PostsRepository, PostsService, UsersRpcClient],
})
export class PostsModule {}
