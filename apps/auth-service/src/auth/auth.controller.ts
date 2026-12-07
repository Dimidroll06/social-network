import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type AssignRoleRequest,
  AuthPatterns,
  type AuthSession,
  type CheckPermissionRequest,
  type IssueSessionRequest,
  type LogoutRequest,
  type PermissionCheck,
  type RefreshRequest,
  type RemoveUserRequest,
  type RevokeUserSessionsRequest,
  type RpcResult,
  type SuccessResponse,
} from '@social-network/contracts';
import { AuthService } from './auth.service';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @MessagePattern(AuthPatterns.IssueSession)
  issueSession(input: IssueSessionRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.issueSession(input);
  }

  @MessagePattern(AuthPatterns.Refresh)
  refresh(input: RefreshRequest): Promise<RpcResult<AuthSession>> {
    return this.auth.refresh(input);
  }

  @MessagePattern(AuthPatterns.Logout)
  logout(input: LogoutRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.logout(input);
  }

  @MessagePattern(AuthPatterns.RevokeUserSessions)
  revokeUserSessions(input: RevokeUserSessionsRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.revokeUserSessions(input);
  }

  @MessagePattern(AuthPatterns.AssignRole)
  assignRole(input: AssignRoleRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.assignRole(input);
  }

  @MessagePattern(AuthPatterns.RemoveUser)
  removeUser(input: RemoveUserRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.removeUser(input);
  }

  @MessagePattern(AuthPatterns.CheckPermission)
  checkPermission(input: CheckPermissionRequest): Promise<RpcResult<PermissionCheck>> {
    return this.auth.checkPermission(input);
  }
}
