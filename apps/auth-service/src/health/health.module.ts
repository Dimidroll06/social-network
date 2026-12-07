import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { PrismaModule } from '../prisma/prisma.module';
import { DatabaseHealthIndicator } from './database.health';
import { HealthController } from './health.controller';

@Module({
  controllers: [HealthController],
  imports: [PrismaModule, TerminusModule],
  providers: [DatabaseHealthIndicator],
})
export class HealthModule {}
