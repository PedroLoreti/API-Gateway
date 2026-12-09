import { Injectable } from '@nestjs/common';
import { RoutingService } from '../routing/routing.service.js';

@Injectable()
export class ProxyService {
  constructor(private readonly routing: RoutingService) {}

  /** URL de destino no upstream, ou undefined se nenhuma rota casar. */
  resolveTarget(path: string): URL | undefined {
    const route = this.routing.resolve(path);
    return route ? new URL(path, route.upstream) : undefined;
  }
}
