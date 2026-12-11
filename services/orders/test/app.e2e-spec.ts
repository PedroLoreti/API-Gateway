import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('Orders (e2e)', () => {
  let app: INestApplication<App>;

  const order = { item: 'Mouse Logitech MX Master 3S', quantity: 2 };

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

  describe('POST /orders', () => {
    it('echoes the order and identifies the service', async () => {
      const res = await request(app.getHttpServer())
        .post('/orders')
        .send(order)
        .expect(201);

      expect(res.body).toEqual({
        service: 'orders',
        order,
        status: 'created',
      });
    });
  });

  describe('fail mode', () => {
    it('responds with ?fail=500 as the status', async () => {
      const res = await request(app.getHttpServer())
        .post('/orders')
        .query({ fail: 500 })
        .send(order)
        .expect(500);

      expect(res.body).toEqual({
        service: 'orders',
        statusCode: 500,
        message: 'Fail mode enabled',
      });
    });

    it('ignores invalid ?fail values', async () => {
      await request(app.getHttpServer())
        .post('/orders')
        .query({ fail: 200 })
        .send(order)
        .expect(201);
    });
  });

  describe('slow mode', () => {
    it('waits ?delay ms before responding', async () => {
      const start = Date.now();

      await request(app.getHttpServer())
        .post('/orders')
        .query({ delay: 200 })
        .send(order)
        .expect(201);

      // Timers may fire a few ms early, so allow a small margin.
      expect(Date.now() - start).toBeGreaterThanOrEqual(190);
    });
  });
});
