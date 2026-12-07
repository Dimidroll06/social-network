/* eslint-disable import/max-dependencies */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AUTH_SERVICE, POSTS_SERVICE, QUEUES, USERS_SERVICE } from '@social-network/contracts';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { PermissionsGuard } from './auth/permissions.guard';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { type Env, envSchema } from './config/env';
import { HealthController } from './health.controller';
import { RedisModule } from './redis/redis.module';

@Module({
  controllers: [AppController, HealthController],
  imports: [
    AuthModule,
    RedisModule,
    ConfigModule.forRoot({
      cache: true,
      envFilePath: ['.env', '../../.env'],
      isGlobal: true,
      validationSchema: envSchema,
    }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', { infer: true }),
          name: 'api-gateway',
        },
      }),
    }),
    ClientsModule.registerAsync([
      {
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
      {
        inject: [ConfigService],
        name: USERS_SERVICE,
        useFactory: (config: ConfigService<Env, true>) => ({
          options: {
            queue: QUEUES.users,
            queueOptions: { durable: true },
            urls: [config.get('RABBITMQ_URL', { infer: true })],
          },
          transport: Transport.RMQ,
        }),
      },
      {
        inject: [ConfigService],
        name: POSTS_SERVICE,
        useFactory: (config: ConfigService<Env, true>) => ({
          options: {
            queue: QUEUES.posts,
            queueOptions: { durable: true },
            urls: [config.get('RABBITMQ_URL', { infer: true })],
          },
          transport: Transport.RMQ,
        }),
      },
    ]),
  ],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_FILTER,
      useClass: ApiExceptionFilter,
    },
  ],
})
export class AppModule {}
