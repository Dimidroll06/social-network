/* eslint-disable promise/prefer-await-to-callbacks, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-member-access */
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { RmqContext } from '@nestjs/microservices';
import { catchError, type Observable, tap, throwError } from 'rxjs';

type RmqChannel = ReturnType<RmqContext['getChannelRef']>;
type RmqMessage = ReturnType<RmqContext['getMessage']>;

function settle(action: () => void): void {
  try {
    action();
  } catch {
    // The channel may already be closed after a reconnect.
  }
}

/**
 * Acknowledges a RabbitMQ delivery after the handler completes and nacks it
 * when the handler fails. Nest's RMQ server with `noAck: false` expects the
 * application to settle each delivery; without this every queue stops at the
 * prefetch limit after the first batch of requests.
 */
@Injectable()
export class RmqAckInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'rpc') {
      return next.handle();
    }

    const rmq = context.switchToRpc().getContext<RmqContext>();
    const channel: RmqChannel = rmq.getChannelRef();
    const message: RmqMessage = rmq.getMessage();

    return next.handle().pipe(
      tap({
        complete: () => {
          settle(() => {
            channel.ack(message);
          });
        },
      }),
      catchError((error: unknown) => {
        settle(() => {
          channel.nack(message, false, false);
        });

        return throwError(() => error);
      }),
    );
  }
}
