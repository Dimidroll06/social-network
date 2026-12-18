import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { defer, Observable } from 'rxjs';
import { runWithRpcContext } from './rpc-context.js';

const DEFAULT_DEADLINE_MS = 10_000;

@Injectable()
export class RpcDeadlineInterceptor implements NestInterceptor {
  private readonly deadlineMs: number;

  constructor(deadlineMs = DEFAULT_DEADLINE_MS) {
    this.deadlineMs = deadlineMs;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const deadlineAt = Date.now() + this.deadlineMs;

    return defer(
      () =>
        new Observable((subscriber) => {
          const subscription = runWithRpcContext({ deadlineAt }, () =>
            next.handle().subscribe(subscriber),
          );

          return () => {
            subscription.unsubscribe();
          };
        }),
    );
  }
}
