import { Test } from '@nestjs/testing';
import { RoutingService } from '../routing/routing.service.js';
import { ProxyModule } from './proxy.module.js';
import { ProxyService } from './proxy.service.js';

describe('ProxyService', () => {
  let proxy: ProxyService;
  let routing: RoutingService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProxyModule],
    }).compile();

    proxy = moduleRef.get(ProxyService);
    routing = moduleRef.get(RoutingService);
  });

  it('monta a URL do upstream para uma rota registrada', () => {
    routing.register({
      pathPrefix: '/users',
      upstream: 'http://localhost:3001',
    });

    expect(proxy.resolveTarget('/users/1')?.href).toBe(
      'http://localhost:3001/users/1',
    );
  });

  it('retorna undefined sem rota', () => {
    expect(proxy.resolveTarget('/orders')).toBeUndefined();
  });
});
