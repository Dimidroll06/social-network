import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { PostsController } from './posts.controller';
import { PostsRpcService } from './posts-rpc.service';

@Module({
  controllers: [PostsController],
  imports: [UsersModule],
  providers: [PostsRpcService],
})
export class PostsModule {}
