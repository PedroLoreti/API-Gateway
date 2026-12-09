import { RoutingService } from './routing.service.js';

describe('RoutingService', () => {
  let routing: RoutingService;

  beforeEach(() => {
    routing = new RoutingService();
    routing.register({
      pathPrefix: '/users',
      upstream: 'http://localhost:3001',
    });
  });

  it('casa o prefixo exato e os subcaminhos', () => {
    expect(routing.resolve('/users')?.upstream).toBe('http://localhost:3001');
    expect(routing.resolve('/users/1')?.upstream).toBe('http://localhost:3001');
  });

  it('não casa prefixo parcial', () => {
    expect(routing.resolve('/usersettings')).toBeUndefined();
  });

  it('retorna undefined quando nenhuma rota casa', () => {
    expect(routing.resolve('/orders')).toBeUndefined();
  });
});
