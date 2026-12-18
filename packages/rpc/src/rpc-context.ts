/* eslint-disable import/exports-last, import/no-nodejs-modules, promise/prefer-await-to-callbacks */
import { AsyncLocalStorage } from 'node:async_hooks';

export interface RpcRequestContext {
  deadlineAt?: number;
  requestId?: string;
}

const storage = new AsyncLocalStorage<RpcRequestContext>();

export function getRpcRequestContext(): RpcRequestContext | undefined {
  return storage.getStore();
}

export function runWithRpcContext<TResult>(
  context: RpcRequestContext,
  callback: () => TResult,
): TResult {
  return storage.run(context, callback);
}
