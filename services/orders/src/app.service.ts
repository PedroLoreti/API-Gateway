import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  async createOrder(order: any) {
    return { service: 'orders', order, status: 'created' };
  }
}
