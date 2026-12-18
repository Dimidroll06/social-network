import { type DynamicModule, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { RpcDeadlineInterceptor } from './rpc-deadline.interceptor.js';

const RPC_CLIENT_OPTIONS = Symbol('RPC_CLIENT_OPTIONS');

export interface RpcClientModuleOptions {
  deadlineMs?: number;
}

@Module({})
export class RpcClientModule {
  static forRoot(options: RpcClientModuleOptions = {}): DynamicModule {
    return {
      module: RpcClientModule,
      providers: [
        { provide: RPC_CLIENT_OPTIONS, useValue: options },
        {
          inject: [RPC_CLIENT_OPTIONS],
          provide: RpcDeadlineInterceptor,
          useFactory: (runtimeOptions: RpcClientModuleOptions): RpcDeadlineInterceptor =>
            new RpcDeadlineInterceptor(runtimeOptions.deadlineMs),
        },
        { provide: APP_INTERCEPTOR, useExisting: RpcDeadlineInterceptor },
      ],
    };
  }
}
