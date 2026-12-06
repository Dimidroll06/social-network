import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { UsersRepository } from '../users/users.repository';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordHasher } from './password-hasher.service';
import { RefreshTokenStore } from './refresh-token.store';
import { TokenService } from './token.service';

@Module({
  controllers: [AuthController],
  exports: [AuthService],
  imports: [RedisModule],
  providers: [AuthService, PasswordHasher, RefreshTokenStore, TokenService, UsersRepository],
})
export class AuthModule {}
