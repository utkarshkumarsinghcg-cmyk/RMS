import { Router, Request, Response, NextFunction } from 'express';
import { BranchController } from './branch.controller';
import { authenticate, requirePermission } from '../../middleware/auth';
import { Permissions } from '@rms/constants';
import {
  createBranchSchema,
  updateBranchSchema,
  switchBranchSchema,
  idParamSchema,
} from '@rms/validators';

const router: Router = Router();

function validateBody(schema: any) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error);
    }
    req.body = result.data;
    next();
  };
}

function validateParams(schema: any) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next(result.error);
    }
    req.params = result.data;
    next();
  };
}

// All branch routes require authentication
router.use(authenticate);

router.get('/', BranchController.list);
router.post('/', requirePermission(Permissions.BRANCH_CREATE), validateBody(createBranchSchema), BranchController.create);
router.post('/switch', validateBody(switchBranchSchema), BranchController.switchBranch);
router.get('/:id', validateParams(idParamSchema), BranchController.getById);
router.patch('/:id', requirePermission(Permissions.BRANCH_UPDATE), validateParams(idParamSchema), validateBody(updateBranchSchema), BranchController.update);

export { router as branchRouter };
