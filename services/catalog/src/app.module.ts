import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller.js';
import { AppService } from './app.service.js';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { SlowModeInterceptor } from './slow-mode/slow-mode.interceptor.js';
import { FailModeInterceptor } from './fail-mode/fail-mode.interceptor.js';

@Module({
  imports: [],
  controllers: [ProductsController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: SlowModeInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: FailModeInterceptor,
    },
  ],
})
export class AppModule {}
