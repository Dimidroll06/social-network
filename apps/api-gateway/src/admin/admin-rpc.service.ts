import { Inject, Injectable } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type AuditListRequest,
  type AuditPage,
  AUTH_SERVICE,
  AuthPatterns,
  type CreateRoleRequest,
  type PermissionsListRequest,
  type PermissionsListResponse,
  POSTS_SERVICE,
  PostsPatterns,
  QUEUES,
  type ReconcileCountersRequest,
  type ReconcileCountersResponse,
  type ReconcileLikesRequest,
  type ReconcileLikesResponse,
  type RolesListRequest,
  type RolesListResponse,
  type RoleTargetRequest,
  type SuccessResponse,
  type UpdateRoleRequest,
  type UserRolesGetRequest,
  type UserRolesGetResponse,
  type UserRolesSetRequest,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';
import { callRpc } from '../common/rpc-call';
import type { MaintenanceResult } from './admin.schemas';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class AdminRpcService {
  private readonly auth: ResilientRpcClient;

  private readonly posts: ResilientRpcClient;

  private readonly users: ResilientRpcClient;

  constructor(
    @Inject(AUTH_SERVICE) authClient: ClientProxy,
    @Inject(USERS_SERVICE) usersClient: ClientProxy,
    @Inject(POSTS_SERVICE) postsClient: ClientProxy,
  ) {
    this.auth = new ResilientRpcClient(authClient, {
      serviceName: QUEUES.auth,
      timeoutMs: RPC_TIMEOUT_MS,
    });
    this.users = new ResilientRpcClient(usersClient, {
      serviceName: QUEUES.users,
      timeoutMs: RPC_TIMEOUT_MS,
    });
    this.posts = new ResilientRpcClient(postsClient, {
      serviceName: QUEUES.posts,
      timeoutMs: RPC_TIMEOUT_MS,
    });
  }

  listRoles(input: RolesListRequest): Promise<RolesListResponse> {
    return callRpc<RolesListResponse>(this.auth, QUEUES.auth, AuthPatterns.RolesList, input);
  }

  createRole(input: CreateRoleRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.auth, QUEUES.auth, AuthPatterns.RoleCreate, input);
  }

  updateRole(input: UpdateRoleRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.auth, QUEUES.auth, AuthPatterns.RoleUpdate, input);
  }

  deleteRole(input: RoleTargetRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.auth, QUEUES.auth, AuthPatterns.RoleDelete, input);
  }

  listPermissions(input: PermissionsListRequest): Promise<PermissionsListResponse> {
    return callRpc<PermissionsListResponse>(
      this.auth,
      QUEUES.auth,
      AuthPatterns.PermissionsList,
      input,
    );
  }

  getUserRoles(input: UserRolesGetRequest): Promise<UserRolesGetResponse> {
    return callRpc<UserRolesGetResponse>(this.auth, QUEUES.auth, AuthPatterns.UserRolesGet, input);
  }

  setUserRoles(input: UserRolesSetRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.auth, QUEUES.auth, AuthPatterns.UserRolesSet, input);
  }

  listAudit(input: AuditListRequest): Promise<AuditPage> {
    return callRpc<AuditPage>(this.auth, QUEUES.auth, AuthPatterns.AuditList, input);
  }

  async reconcileFollowCounters(input: ReconcileCountersRequest): Promise<MaintenanceResult> {
    const { usersUpdated } = await callRpc<ReconcileCountersResponse>(
      this.users,
      QUEUES.users,
      UsersPatterns.MaintenanceReconcileCounters,
      input,
    );

    return { updated: usersUpdated };
  }

  async reconcileLikeCounters(input: ReconcileLikesRequest): Promise<MaintenanceResult> {
    const { postsUpdated } = await callRpc<ReconcileLikesResponse>(
      this.posts,
      QUEUES.posts,
      PostsPatterns.ReconcileLikeCounts,
      input,
    );

    return { updated: postsUpdated };
  }
}
