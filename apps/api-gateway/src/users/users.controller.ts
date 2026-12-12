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
  Query,
} from '@nestjs/common';
import { toAuthPrincipal } from '@social-network/auth';
import {
  type AccessTokenClaims,
  type AuthContext,
  type AuthSession,
  type ChangeIdentityBody,
  changeIdentityBodySchema,
  type FollowState,
  type OwnProfile,
  type PaginationQuery,
  paginationQuerySchema,
  PERMISSIONS,
  type SearchUsersQuery,
  searchUsersQuerySchema,
  type UpdatePrivacyBody,
  updatePrivacyBodySchema,
  type UpdateProfileBody,
  updateProfileBodySchema,
  usernameParamSchema,
  type UserProfile,
  type UsersPage,
} from '@social-network/contracts';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/permissions.decorator';
import { UsersRpcService } from './users-rpc.service';

function authContext(user: AccessTokenClaims): AuthContext {
  return { principal: toAuthPrincipal(user) };
}

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersRpcService) {}

  @Get('search')
  @RequirePermissions(PERMISSIONS.ProfileRead)
  search(
    @CurrentUser() user: AccessTokenClaims,
    @Query({ schema: searchUsersQuerySchema }) query: SearchUsersQuery,
  ): Promise<UsersPage> {
    return this.users.search({ ...query, auth: authContext(user) });
  }

  @Get('me')
  @RequirePermissions(PERMISSIONS.ProfileRead)
  me(@CurrentUser() user: AccessTokenClaims): Promise<OwnProfile> {
    return this.users.me({ auth: authContext(user) });
  }

  @Patch('me')
  @RequirePermissions(PERMISSIONS.ProfileWrite)
  update(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: updateProfileBodySchema }) body: UpdateProfileBody,
  ): Promise<OwnProfile> {
    return this.users.updateProfile({ ...body, auth: authContext(user) });
  }

  @Patch('me/privacy')
  @RequirePermissions(PERMISSIONS.ProfileWrite)
  updatePrivacy(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: updatePrivacyBodySchema }) body: UpdatePrivacyBody,
  ): Promise<OwnProfile> {
    return this.users.updatePrivacy({ ...body, auth: authContext(user) });
  }

  @Patch('me/identity')
  @RequirePermissions(PERMISSIONS.ProfileWrite)
  changeIdentity(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: changeIdentityBodySchema }) body: ChangeIdentityBody,
  ): Promise<AuthSession> {
    return this.users.changeIdentity({ ...body, auth: authContext(user) });
  }

  @Get(':username')
  @RequirePermissions(PERMISSIONS.ProfileRead)
  profile(
    @CurrentUser() user: AccessTokenClaims,
    @Param('username', { schema: usernameParamSchema }) username: string,
  ): Promise<UserProfile> {
    return this.users.getProfile({ auth: authContext(user), username });
  }

  @Get(':username/followers')
  @RequirePermissions(PERMISSIONS.ProfileRead)
  followers(
    @CurrentUser() user: AccessTokenClaims,
    @Param('username', { schema: usernameParamSchema }) username: string,
    @Query({ schema: paginationQuerySchema }) query: PaginationQuery,
  ): Promise<UsersPage> {
    return this.users.followers({ ...query, auth: authContext(user), username });
  }

  @Get(':username/following')
  @RequirePermissions(PERMISSIONS.ProfileRead)
  following(
    @CurrentUser() user: AccessTokenClaims,
    @Param('username', { schema: usernameParamSchema }) username: string,
    @Query({ schema: paginationQuerySchema }) query: PaginationQuery,
  ): Promise<UsersPage> {
    return this.users.following({ ...query, auth: authContext(user), username });
  }

  @Post(':username/follow')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ProfileRead)
  follow(
    @CurrentUser() user: AccessTokenClaims,
    @Param('username', { schema: usernameParamSchema }) username: string,
  ): Promise<FollowState> {
    return this.users.follow({ auth: authContext(user), username });
  }

  @Delete(':username/follow')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ProfileRead)
  unfollow(
    @CurrentUser() user: AccessTokenClaims,
    @Param('username', { schema: usernameParamSchema }) username: string,
  ): Promise<FollowState> {
    return this.users.unfollow({ auth: authContext(user), username });
  }
}
