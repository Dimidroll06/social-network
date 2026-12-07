import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type FindUserByIdRequest,
  type PublicUser,
  type RpcFailure,
  type RpcResult,
  UsersPatterns,
} from '@social-network/contracts';
import { toPublicUser } from './users.mapper';
import { UsersRepository } from './users.repository';

function notFound(): RpcFailure {
  return {
    error: { code: 'not_found', message: 'User is not found' },
    ok: false,
  };
}

@Controller()
export class IdentityController {
  constructor(private readonly users: UsersRepository) {}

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
}
