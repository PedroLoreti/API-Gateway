import { Controller, Get, Query } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getProducts(@Query('category') category?: string) {
    const data = this.appService.getProducts(category);

    return {
      service: 'catalog',
      category: category ?? null,
      total: data.length,
      data,
    };
  }
}
