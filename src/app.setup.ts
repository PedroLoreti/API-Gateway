import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { healthRoutes } from './health/health.route.js';

export function setupApp(app: INestApplication): INestApplication {
  app.use(helmet());
  app.use('/health', healthRoutes());
  return app;
}
