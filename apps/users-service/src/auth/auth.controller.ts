import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
  type LogoutRequest,
  type RefreshRequest,
  type RegisterRequest,
  type RpcResult,
  type SuccessResponse,
  UsersPatterns,
} from '@social-network/contracts';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @MessagePattern(UsersPatterns.Register)
  register(input: RegisterRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.register(input);
  }

  @MessagePattern(UsersPatterns.Login)
  login(input: LoginRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.login(input);
  }

  @MessagePattern(UsersPatterns.Refresh)
  refresh(input: RefreshRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.refresh(input);
  }

  @MessagePattern(UsersPatterns.Logout)
  logout(input: LogoutRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.logout(input);
  }

  @MessagePattern(UsersPatterns.ChangePassword)
  changePassword(input: ChangePasswordRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.changePassword(input);
  }
}
