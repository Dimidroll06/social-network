import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { AuthController } from './auth.controller';
import { AuthRpcService } from './auth-rpc.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PermissionsGuard } from './permissions.guard';
import { TokenVerifierService } from './token-verifier.service';
import { UsersRpcService } from './users-rpc.service';

@Module({
  controllers: [AuthController],
  exports: [JwtAuthGuard, PermissionsGuard],
  imports: [RedisModule],
  providers: [
    AuthRpcService,
    JwtAuthGuard,
    PermissionsGuard,
    TokenVerifierService,
    UsersRpcService,
  ],
})
export class AuthModule {}
