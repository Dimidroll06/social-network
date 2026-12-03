import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { POSTS_SERVICE, QUEUES, USERS_SERVICE } from '@social-network/contracts';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { type Env, envSchema } from './config/env';
import { HealthController } from './health.controller';

@Module({
  controllers: [AppController, HealthController],
  imports: [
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
  providers: [AppService],
})
export class AppModule {}
