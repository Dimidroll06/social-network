import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AccessTokenClaims,
  type AuditPage,
  PERMISSIONS,
  type PermissionsListResponse,
  type RolesListResponse,
  type SuccessResponse,
  type UserRolesGetResponse,
} from '@social-network/contracts';
import { authContext } from '../auth/auth-context';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/permissions.decorator';
import { uuidParamSchema } from '../common/uuid-param.schema';
import { AdminRpcService } from './admin-rpc.service';
import {
  type AuditQuery,
  auditQuerySchema,
  type CreateRoleBody,
  createRoleBodySchema,
  type MaintenanceResult,
  type SetUserRolesBody,
  setUserRolesBodySchema,
  type UpdateRoleBody,
  updateRoleBodySchema,
} from './admin.schemas';

@Controller('admin')
@RequirePermissions(PERMISSIONS.AdminManage)
export class AdminController {
  constructor(private readonly admin: AdminRpcService) {}

  @Get('roles')
  listRoles(@CurrentUser() user: AccessTokenClaims): Promise<RolesListResponse> {
    return this.admin.listRoles({ auth: authContext(user) });
  }

  @Post('roles')
  createRole(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: createRoleBodySchema }) body: CreateRoleBody,
  ): Promise<SuccessResponse> {
    return this.admin.createRole({ ...body, auth: authContext(user) });
  }

  @Patch('roles/:roleId')
  updateRole(
    @CurrentUser() user: AccessTokenClaims,
    @Param('roleId', { schema: uuidParamSchema }) roleId: string,
    @Body({ schema: updateRoleBodySchema }) body: UpdateRoleBody,
  ): Promise<SuccessResponse> {
    return this.admin.updateRole({ ...body, auth: authContext(user), roleId });
  }

  @Delete('roles/:roleId')
  deleteRole(
    @CurrentUser() user: AccessTokenClaims,
    @Param('roleId', { schema: uuidParamSchema }) roleId: string,
  ): Promise<SuccessResponse> {
    return this.admin.deleteRole({ auth: authContext(user), roleId });
  }

  @Get('permissions')
  listPermissions(@CurrentUser() user: AccessTokenClaims): Promise<PermissionsListResponse> {
    return this.admin.listPermissions({ auth: authContext(user) });
  }

  @Get('users/:userId/roles')
  getUserRoles(
    @CurrentUser() user: AccessTokenClaims,
    @Param('userId', { schema: uuidParamSchema }) userId: string,
  ): Promise<UserRolesGetResponse> {
    return this.admin.getUserRoles({ auth: authContext(user), userId });
  }

  @Put('users/:userId/roles')
  setUserRoles(
    @CurrentUser() user: AccessTokenClaims,
    @Param('userId', { schema: uuidParamSchema }) userId: string,
    @Body({ schema: setUserRolesBodySchema }) body: SetUserRolesBody,
  ): Promise<SuccessResponse> {
    return this.admin.setUserRoles({ ...body, auth: authContext(user), userId });
  }

  @Get('audit')
  listAudit(
    @CurrentUser() user: AccessTokenClaims,
    @Query({ schema: auditQuerySchema }) query: AuditQuery,
  ): Promise<AuditPage> {
    return this.admin.listAudit({ ...query, auth: authContext(user) });
  }

  @Post('maintenance/reconcile-follow-counters')
  @HttpCode(HttpStatus.OK)
  reconcileFollowCounters(@CurrentUser() user: AccessTokenClaims): Promise<MaintenanceResult> {
    return this.admin.reconcileFollowCounters({ auth: authContext(user) });
  }

  @Post('maintenance/reconcile-like-counters')
  @HttpCode(HttpStatus.OK)
  reconcileLikeCounters(@CurrentUser() user: AccessTokenClaims): Promise<MaintenanceResult> {
    return this.admin.reconcileLikeCounters({ auth: authContext(user) });
  }
}
