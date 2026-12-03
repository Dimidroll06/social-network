import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { type Env, envSchema } from './config/env';
import { HealthModule } from './health/health.module';
import { PostsController } from './posts.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  controllers: [AppController, PostsController],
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
          name: 'posts-service',
        },
      }),
    }),
    HealthModule,
    PrismaModule,
  ],
  providers: [AppService],
})
export class AppModule {}
