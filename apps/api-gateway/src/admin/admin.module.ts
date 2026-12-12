import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminRpcService } from './admin-rpc.service';

@Module({
  controllers: [AdminController],
  providers: [AdminRpcService],
})
export class AdminModule {}
