/* eslint-disable import/max-dependencies */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AUTH_SERVICE, QUEUES } from '@social-network/contracts';
import type { Env } from '../config/env';
import { AuthRpcClient } from './auth-rpc.client';
import { FollowsController } from './follows.controller';
import { FollowsRepository } from './follows.repository';
import { FollowsService } from './follows.service';
import { IdentityChangeService } from './identity-change.service';
import { IdentityController } from './identity.controller';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceService } from './maintenance.service';
import { PasswordHasher } from './password-hasher.service';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { RelationshipsController } from './relationships.controller';
import { RelationshipsService } from './relationships.service';
import { UsersAuthController } from './users-auth.controller';
import { UsersAuthService } from './users-auth.service';
import { UsersRepository } from './users.repository';

@Module({
  controllers: [
    FollowsController,
    IdentityController,
    MaintenanceController,
    ProfilesController,
    RelationshipsController,
    UsersAuthController,
  ],
  exports: [UsersRepository],
  imports: [
    ClientsModule.registerAsync([
      {
        imports: [ConfigModule],
        inject: [ConfigService],
        name: AUTH_SERVICE,
        useFactory: (config: ConfigService<Env, true>) => ({
          options: {
            queue: QUEUES.auth,
            queueOptions: { durable: true },
            urls: [config.get('RABBITMQ_URL', { infer: true })],
          },
          transport: Transport.RMQ,
        }),
      },
    ]),
  ],
  providers: [
    AuthRpcClient,
    FollowsRepository,
    FollowsService,
    IdentityChangeService,
    MaintenanceService,
    PasswordHasher,
    ProfilesService,
    RelationshipsService,
    UsersAuthService,
    UsersRepository,
  ],
})
export class UsersModule {}
