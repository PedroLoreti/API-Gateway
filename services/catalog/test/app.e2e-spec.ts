import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import type { Product } from './../src/app.service.js';

describe('Catalog (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /products', () => {
    it('lists every product and identifies the service', async () => {
      const res = await request(app.getHttpServer())
        .get('/products')
        .expect(200);

      expect(res.body).toMatchObject({
        service: 'catalog',
        category: null,
        total: 10,
      });
    });

    it('filters by category', async () => {
      const res = await request(app.getHttpServer())
        .get('/products')
        .query({ category: 'Periféricos' })
        .expect(200);

      expect(res.body).toMatchObject({
        service: 'catalog',
        category: 'Periféricos',
        total: 3,
      });
      for (const product of res.body.data as Product[]) {
        expect(product.category).toBe('Periféricos');
      }
    });
  });

  describe('fail mode', () => {
    it.each([400, 500, 503, 599])(
      'responds with ?fail=%i as the status',
      async (status) => {
        const res = await request(app.getHttpServer())
          .get('/products')
          .query({ fail: status })
          .expect(status);

        expect(res.body).toEqual({
          service: 'catalog',
          statusCode: status,
          message: 'Fail mode enabled',
        });
      },
    );

    it.each(['abc', '200', '1', '503.5', '600'])(
      'ignores invalid ?fail=%s',
      async (fail) => {
        const res = await request(app.getHttpServer())
          .get('/products')
          .query({ fail })
          .expect(200);

        expect(res.body).toMatchObject({ service: 'catalog' });
      },
    );
  });

  describe('slow mode', () => {
    // Timers may fire a few ms early, so allow a small margin.
    const minElapsed = 190;

    it('waits ?delay ms before responding', async () => {
      const start = Date.now();

      await request(app.getHttpServer())
        .get('/products')
        .query({ delay: 200 })
        .expect(200);

      expect(Date.now() - start).toBeGreaterThanOrEqual(minElapsed);
    });

    it('waits ?delay ms before failing when combined with ?fail', async () => {
      const start = Date.now();

      await request(app.getHttpServer())
        .get('/products')
        .query({ delay: 200, fail: 503 })
        .expect(503);

      expect(Date.now() - start).toBeGreaterThanOrEqual(minElapsed);
    });
  });
});
