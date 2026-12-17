import { Router } from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getLogs, deleteLog } from '../controllers/logs.controller.js';
import { validateQuery, validateParams } from '../middleware/validator.js';
import { getLogsSchema, deleteLogSchema } from '../validators/logs.validator.js';

const router: Router = Router();

// Requests
router.get('/', isAuthenticated, validateQuery(getLogsSchema), asyncHandler(getLogs));
router.delete('/:id', isAuthenticated, validateParams(deleteLogSchema), asyncHandler(deleteLog));

export default router;
