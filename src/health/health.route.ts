import { Router } from 'express';
import { healthController } from './health.controller.js';

export function healthRoutes(): Router {
  const router = Router();
  router.get('/', healthController);
  return router;
}
