import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersRpcService } from './users-rpc.service';

@Module({
  controllers: [UsersController],
  exports: [UsersRpcService],
  providers: [UsersRpcService],
})
export class UsersModule {}
