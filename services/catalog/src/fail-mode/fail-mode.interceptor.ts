import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class FailModeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const { query } = context.switchToHttp().getRequest<Request>();
    const status = Number(query['fail']);

    if (Number.isInteger(status) && status >= 400 && status <= 599) {
      throw new HttpException(
        {
          service: 'catalog',
          statusCode: status,
          message: 'Fail mode enabled',
        },
        status,
      );
    }

    return next.handle();
  }
}
