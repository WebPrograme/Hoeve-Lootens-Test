import { Router } from 'express';
import { getEvents, createEvent, removeEvent, startEvent, endEvent, requestEvent } from '../controllers/events.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { isAuthenticated } from '../middleware/auth.js';
import { validate, validateParams } from '../middleware/validator.js';
import { eventSchema, eventNameSchema, eventRequestSchema } from '../validators/events.validator.js';

const router: Router = Router();

router.get('/', asyncHandler(getEvents));
router.post('/create', isAuthenticated, validate(eventSchema), asyncHandler(createEvent));
router.delete('/remove/:name', isAuthenticated, validateParams(eventNameSchema), asyncHandler(removeEvent));
router.post('/start/:name', isAuthenticated, validateParams(eventNameSchema), asyncHandler(startEvent));
router.post('/end/:name', isAuthenticated, validateParams(eventNameSchema), asyncHandler(endEvent));
router.post('/request', validate(eventRequestSchema), asyncHandler(requestEvent));

export default router;
