/* eslint-disable import/max-dependencies */
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { toAuthPrincipal } from '@social-network/auth';
import {
  type AccessTokenClaims,
  type AuthIdentity,
  type AuthSession,
  type ChangePasswordBody,
  changePasswordBodySchema,
  type LoginRequest,
  loginRequestSchema,
  type LogoutBody,
  logoutBodySchema,
  PERMISSIONS,
  type RefreshRequest,
  refreshRequestSchema,
  type RegisterRequest,
  registerRequestSchema,
} from '@social-network/contracts';
import { authRateLimit, authRateLimitTtl } from '../config/auth-rate-limit';
import { AuthRpcService } from './auth-rpc.service';
import { CurrentUser } from './current-user.decorator';
import { Public } from './public.decorator';
import { RequirePermissions } from './permissions.decorator';
import { TokenVerifierService } from './token-verifier.service';
import { UsersRpcService } from './users-rpc.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthRpcService,
    private readonly users: UsersRpcService,
    private readonly tokens: TokenVerifierService,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: authRateLimit, ttl: authRateLimitTtl } })
  register(@Body({ schema: registerRequestSchema }) body: RegisterRequest): Promise<AuthSession> {
    return this.users.register(body);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: authRateLimit, ttl: authRateLimitTtl } })
  login(@Body({ schema: loginRequestSchema }) body: LoginRequest): Promise<AuthSession> {
    return this.users.login(body);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: authRateLimit, ttl: authRateLimitTtl } })
  refresh(@Body({ schema: refreshRequestSchema }) body: RefreshRequest): Promise<AuthSession> {
    return this.auth.refresh(body);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: logoutBodySchema }) body: LogoutBody,
  ): Promise<void> {
    await this.auth.logout({
      auth: { principal: toAuthPrincipal(user) },
      refreshToken: body.refreshToken,
    });
  }

  @Post('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(PERMISSIONS.AuthChangePassword)
  async changePassword(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: changePasswordBodySchema }) body: ChangePasswordBody,
  ): Promise<void> {
    await this.users.changePassword({
      auth: { principal: toAuthPrincipal(user) },
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
  }

  @Get('me')
  me(@CurrentUser() user: AccessTokenClaims): AuthIdentity {
    return {
      permissions: user.permissions,
      roles: user.roles,
      user: {
        email: user.email,
        id: user.sub,
        username: user.username,
      },
    };
  }
}
