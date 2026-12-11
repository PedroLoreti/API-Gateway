import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { setTimeout as sleep } from 'node:timers/promises';

@Injectable()
export class SlowModeInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler) {
    const { query } = context.switchToHttp().getRequest<Request>();
    const delay = Number(query['delay']);

    if (delay > 0) {
      await sleep(Math.min(delay, 10_000));
    }

    return next.handle();
  }
}
