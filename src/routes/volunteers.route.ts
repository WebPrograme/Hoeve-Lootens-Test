import { Router } from 'express';
import { getVolunteers, getPublicVolunteers, editDayTimes, removeTask, addShift, addVolunteer, transferVolunteer, removeVolunteers } from '../controllers/volunteers.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { isAuthenticated } from '../middleware/auth.js';
import { validate, validateParams } from '../middleware/validator.js';
import { volunteerSchema, shiftSchema, removeTaskSchema, transferVolunteerSchema, editDayTimesSchema, removeVolunteersSchema } from '../validators/volunteers.validator.js';

const router: Router = Router();

// Requests
router.get('/', isAuthenticated, asyncHandler(getVolunteers));
router.get('/public', asyncHandler(getPublicVolunteers));
router.delete('/remove/task', isAuthenticated, validate(removeTaskSchema), asyncHandler(removeTask));
router.post('/add/shift', isAuthenticated, validate(shiftSchema), asyncHandler(addShift));
router.post('/add/volunteer', validate(volunteerSchema), asyncHandler(addVolunteer));
router.post('/transfer/volunteer', isAuthenticated, validate(transferVolunteerSchema), asyncHandler(transferVolunteer));
router.post('/edit/day/times', isAuthenticated, validate(editDayTimesSchema), asyncHandler(editDayTimes));
router.delete('/remove/volunteers', isAuthenticated, validate(removeVolunteersSchema), asyncHandler(removeVolunteers));

export default router;
