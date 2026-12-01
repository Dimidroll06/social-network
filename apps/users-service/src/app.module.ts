import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { envSchema } from './config/env';
import { PrismaModule } from './prisma/prisma.module';
import { UsersController } from './users.controller';

@Module({
  controllers: [AppController, UsersController],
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
