import { Injectable } from '@nestjs/common';

export interface Route {
  /** Prefixo do caminho de entrada, ex.: '/users' */
  pathPrefix: string;
  /** URL base do upstream, ex.: 'http://users-service:3001' */
  upstream: string;
}

@Injectable()
export class RoutingService {
  private readonly routes: Route[] = [];

  register(route: Route): void {
    this.routes.push(route);
  }

  resolve(path: string): Route | undefined {
    return this.routes.find(
      ({ pathPrefix }) =>
        path === pathPrefix || path.startsWith(`${pathPrefix}/`),
    );
  }
}
