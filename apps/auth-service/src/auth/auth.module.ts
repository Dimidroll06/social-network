import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { UsersRpcModule } from '../users/users-rpc.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RbacRepository } from './rbac.repository';
import { RefreshTokenStore } from './refresh-token.store';
import { TokenService } from './token.service';

@Module({
  controllers: [AuthController],
  exports: [AuthService],
  imports: [RedisModule, UsersRpcModule],
  providers: [AuthService, RbacRepository, RefreshTokenStore, TokenService],
})
export class AuthModule {}
