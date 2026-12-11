import { Injectable } from '@nestjs/common';

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
}

@Injectable()
export class AppService {
  private readonly products: Product[] = [
    {
      id: 1,
      name: 'Notebook Dell Inspiron 15',
      category: 'Informática',
      price: 3899.9,
      stock: 12,
    },
    {
      id: 2,
      name: 'Mouse Logitech MX Master 3S',
      category: 'Periféricos',
      price: 649.0,
      stock: 40,
    },
    {
      id: 3,
      name: 'Teclado Mecânico Redragon Kumara',
      category: 'Periféricos',
      price: 229.9,
      stock: 55,
    },
    {
      id: 4,
      name: 'Monitor LG UltraWide 29"',
      category: 'Monitores',
      price: 1299.0,
      stock: 18,
    },
    {
      id: 5,
      name: 'Headset HyperX Cloud II',
      category: 'Áudio',
      price: 549.9,
      stock: 27,
    },
    {
      id: 6,
      name: 'Webcam Logitech C920',
      category: 'Periféricos',
      price: 399.0,
      stock: 33,
    },
    {
      id: 7,
      name: 'SSD Kingston NV2 1TB',
      category: 'Armazenamento',
      price: 369.9,
      stock: 64,
    },
    {
      id: 8,
      name: 'Smartphone Samsung Galaxy S24',
      category: 'Celulares',
      price: 4299.0,
      stock: 9,
    },
    {
      id: 9,
      name: 'Cadeira Gamer ThunderX3',
      category: 'Móveis',
      price: 1199.9,
      stock: 14,
    },
    {
      id: 10,
      name: 'Hub USB-C 7 em 1',
      category: 'Acessórios',
      price: 189.9,
      stock: 80,
    },
  ];

  getProducts(category?: string): Product[] {
    if (!category) {
      return this.products;
    }

    return this.products.filter(
      (product) => product.category.toLowerCase() === category.toLowerCase(),
    );
  }
}
