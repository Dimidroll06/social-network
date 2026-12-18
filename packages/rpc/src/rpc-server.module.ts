import { type DynamicModule, Module } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import Redis from 'ioredis';
import { RedisRpcIdempotencyStore } from './redis-rpc-idempotency.store.js';
import { RpcEnvelopePipe } from './rpc-envelope.pipe.js';
import {
  RPC_IDEMPOTENCY_STORE,
  RPC_REDIS_CLIENT,
  RPC_SERVER_OPTIONS,
} from './rpc-idempotency.store.js';
import { RmqAckInterceptor } from './rmq-ack.interceptor.js';
import { RpcServerInterceptor, type RpcServerRuntimeOptions } from './rpc-server.interceptor.js';

const DEFAULT_REDIS_URL = 'redis://localhost:6379';

export type RpcServerModuleOptions = RpcServerRuntimeOptions;

@Module({})
export class RpcServerModule {
  static forRoot(options: RpcServerModuleOptions = {}): DynamicModule {
    return {
      module: RpcServerModule,
      providers: [
        { provide: RPC_SERVER_OPTIONS, useValue: options },
        {
          inject: [RPC_SERVER_OPTIONS],
          provide: RPC_REDIS_CLIENT,
          useFactory: (runtimeOptions: RpcServerModuleOptions): Redis => {
            const redisUrl = runtimeOptions.redisUrl ?? process.env.REDIS_URL ?? DEFAULT_REDIS_URL;

            return new Redis(redisUrl, {
              lazyConnect: true,
              maxRetriesPerRequest: 3,
            });
          },
        },
        {
          inject: [RPC_REDIS_CLIENT],
          provide: RPC_IDEMPOTENCY_STORE,
          useFactory: (redis: Redis): RedisRpcIdempotencyStore =>
            new RedisRpcIdempotencyStore(redis),
        },
        RmqAckInterceptor,
        {
          inject: [RPC_IDEMPOTENCY_STORE, RPC_SERVER_OPTIONS, RmqAckInterceptor],
          provide: RpcServerInterceptor,
          useFactory: (
            store: RedisRpcIdempotencyStore,
            runtimeOptions: RpcServerModuleOptions,
            ack: RmqAckInterceptor,
          ): RpcServerInterceptor => new RpcServerInterceptor(store, runtimeOptions, ack),
        },
        RpcEnvelopePipe,
        { provide: APP_PIPE, useExisting: RpcEnvelopePipe },
        { provide: APP_INTERCEPTOR, useExisting: RpcServerInterceptor },
      ],
    };
  }
}
