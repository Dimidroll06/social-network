import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type RpcResult,
  type SuccessResponse,
  UsersPatterns,
} from '@social-network/contracts';
import { UsersAuthService } from './users-auth.service';

@Controller()
export class UsersAuthController {
  constructor(private readonly auth: UsersAuthService) {}

  @MessagePattern(UsersPatterns.Register)
  register(input: RegisterRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.register(input);
  }

  @MessagePattern(UsersPatterns.Login)
  login(input: LoginRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.login(input);
  }

  @MessagePattern(UsersPatterns.ChangePassword)
  changePassword(input: ChangePasswordRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.changePassword(input);
  }
}
