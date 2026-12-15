import { Router } from 'express';
import { HealthController } from './health.controller';

const router: Router = Router();

// Health endpoints
router.get('/health', HealthController.checkHealth);
router.get('/api/v1/health', HealthController.checkHealth);

export { router as healthRouter };
