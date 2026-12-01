import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersController } from './users.controller';

@Module({
  controllers: [AppController, UsersController],
  imports: [PrismaModule],
  providers: [AppService],
})
export class AppModule {}
