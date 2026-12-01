import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { envSchema } from './config/env';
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
    PrismaModule,
  ],
  providers: [AppService],
})
export class AppModule {}
