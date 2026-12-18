import { Injectable, type PipeTransform } from '@nestjs/common';
import { unwrapRpcEnvelope } from './rpc-protocol.js';

@Injectable()
export class RpcEnvelopePipe implements PipeTransform {
  transform(value: unknown): unknown {
    return unwrapRpcEnvelope(value);
  }
}
