import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type AuthSession,
  type ChangeIdentityRequest,
  type FindUserByIdRequest,
  type PublicUser,
  type RpcFailure,
  type RpcResult,
  USER_ERROR_CODES,
  UsersPatterns,
} from '@social-network/contracts';
import { IdentityChangeService } from './identity-change.service';
import { toPublicUser } from './users.mapper';
import { UsersRepository } from './users.repository';

function notFound(): RpcFailure {
  return {
    error: { code: USER_ERROR_CODES.NotFound, message: 'User is not found' },
    ok: false,
  };
}

@Controller()
export class IdentityController {
  constructor(
    private readonly users: UsersRepository,
    private readonly identityChange: IdentityChangeService,
  ) {}

  @MessagePattern(UsersPatterns.IdentityFindById)
  async findById(input: FindUserByIdRequest): Promise<RpcResult<PublicUser>> {
    const user = await this.users.findById(input.id);

    if (user === null) {
      return notFound();
    }

    return {
      data: toPublicUser(user),
      ok: true,
    };
  }

  @MessagePattern(UsersPatterns.IdentityChange)
  changeIdentity(input: ChangeIdentityRequest): Promise<RpcResult<AuthSession>> {
    return this.identityChange.changeIdentity(input);
  }
}
