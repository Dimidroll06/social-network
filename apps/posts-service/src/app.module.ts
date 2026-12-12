/* eslint-disable import/max-dependencies */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ClientsModule, type ClientsProviderAsyncOptions, Transport } from '@nestjs/microservices';
import { AUTH_SERVICE, POSTS_SERVICE, QUEUES, USERS_SERVICE } from '@social-network/contracts';
import { RmqAckInterceptor } from '@social-network/rpc';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { type Env, envSchema } from './config/env';
import { HealthModule } from './health/health.module';
import { PostsModule } from './posts/posts.module';
import { PostsController } from './posts.controller';
import { PrismaModule } from './prisma/prisma.module';

function rpcClientOptions(name: string, queue: string): ClientsProviderAsyncOptions {
  return {
    imports: [ConfigModule],
    inject: [ConfigService],
    name,
    useFactory: (config: ConfigService<Env, true>) => ({
      options: {
        queue,
        queueOptions: { durable: true },
        urls: [config.get('RABBITMQ_URL', { infer: true })],
      },
      transport: Transport.RMQ,
    }),
  };
}

@Module({
  controllers: [AppController, PostsController],
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: ['.env', '../../.env'],
      isGlobal: true,
      validationSchema: envSchema,
    }),
    ClientsModule.registerAsync({
      clients: [
        rpcClientOptions(AUTH_SERVICE, QUEUES.auth),
        rpcClientOptions(USERS_SERVICE, QUEUES.users),
        rpcClientOptions(POSTS_SERVICE, QUEUES.posts),
      ],
      isGlobal: true,
    }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', { infer: true }),
          name: 'posts-service',
        },
      }),
    }),
    HealthModule,
    PostsModule,
    PrismaModule,
  ],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RmqAckInterceptor,
    },
  ],
})
export class AppModule {}
