import { Body, Controller, Post } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly appService: AppService) {}

  @Post()
  createOrder(@Body() body: any) {
    return this.appService.createOrder(body);
  }
}
