/* eslint-disable eslint/init-declarations, eslint/max-params, eslint/max-statements */
import { GatewayTimeoutException, ServiceUnavailableException } from '@nestjs/common';
import type { RpcResult } from '@social-network/contracts';
import {
  ResilientRpcClient,
  RpcDeadlineExceededError,
  RpcUnavailableError,
} from '@social-network/rpc';
import { toHttpException } from './rpc-error.mapper';

/**
 * Sends an RPC through a resilient client and keeps the shared
 * `RpcResult` to HTTP exception mapping in one place.
 */
export async function callRpc<TResult>(
  client: ResilientRpcClient,
  serviceName: string,
  pattern: string,
  input: unknown,
): Promise<TResult> {
  let result: RpcResult<TResult>;

  try {
    result = await client.send<RpcResult<TResult>>(pattern, input);
  } catch (error) {
    if (error instanceof RpcDeadlineExceededError) {
      throw new GatewayTimeoutException({
        code: error.code,
        message: `${serviceName} deadline exceeded`,
      });
    }

    if (error instanceof RpcUnavailableError) {
      throw new ServiceUnavailableException({
        code: error.code,
        message: `${serviceName} is unavailable`,
      });
    }

    throw error;
  }

  if (!result.ok) {
    throw toHttpException(result.error);
  }

  return result.data;
}
