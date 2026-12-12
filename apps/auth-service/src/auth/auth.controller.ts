import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type AssignRoleRequest,
  type AuditListRequest,
  type AuditPage,
  AuthPatterns,
  type AuthSession,
  type CheckPermissionRequest,
  type CreateRoleRequest,
  type IssueSessionRequest,
  type LogoutRequest,
  type PermissionCheck,
  type PermissionsListRequest,
  type PermissionsListResponse,
  type RefreshRequest,
  type RemoveUserRequest,
  type RevokeUserSessionsRequest,
  type RolesListRequest,
  type RolesListResponse,
  type RoleTargetRequest,
  type RpcResult,
  type SuccessResponse,
  type UpdateRoleRequest,
  type UserRolesGetRequest,
  type UserRolesGetResponse,
  type UserRolesSetRequest,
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

  @MessagePattern(AuthPatterns.RolesList)
  listRoles(input: RolesListRequest): Promise<RpcResult<RolesListResponse>> {
    return this.auth.listRoles(input);
  }

  @MessagePattern(AuthPatterns.RoleCreate)
  createRole(input: CreateRoleRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.createRole(input);
  }

  @MessagePattern(AuthPatterns.RoleUpdate)
  updateRole(input: UpdateRoleRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.updateRole(input);
  }

  @MessagePattern(AuthPatterns.RoleDelete)
  deleteRole(input: RoleTargetRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.deleteRole(input);
  }

  @MessagePattern(AuthPatterns.PermissionsList)
  listPermissions(input: PermissionsListRequest): Promise<RpcResult<PermissionsListResponse>> {
    return this.auth.listPermissions(input);
  }

  @MessagePattern(AuthPatterns.UserRolesGet)
  getUserRoles(input: UserRolesGetRequest): Promise<RpcResult<UserRolesGetResponse>> {
    return this.auth.getUserRoles(input);
  }

  @MessagePattern(AuthPatterns.UserRolesSet)
  setUserRoles(input: UserRolesSetRequest): Promise<RpcResult<SuccessResponse>> {
    return this.auth.setUserRoles(input);
  }

  @MessagePattern(AuthPatterns.AuditList)
  listAudit(input: AuditListRequest): Promise<RpcResult<AuditPage>> {
    return this.auth.listAudit(input);
  }
}
