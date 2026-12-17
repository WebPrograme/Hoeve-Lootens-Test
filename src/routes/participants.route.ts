import { Router } from 'express';
import {
	getParticipants,
	getParticipantByEmail,
	getParticipantByUserCode,
	addParticipant,
	addParticipantFree,
	removeParticipant,
	addPayment,
	sendPaymentReminders,
	validateQRCode,
} from '../controllers/participants.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { isAuthenticated } from '../middleware/auth.js';
import { validate, validateParams } from '../middleware/validator.js';
import schema from '../validators/participants.validator.js';

const router: Router = Router();

router.get('/', isAuthenticated, asyncHandler(getParticipants));
router.get('/email/:Event/:Email', validateParams(schema.participantEmailSchema), asyncHandler(getParticipantByEmail));
router.get('/usercode/:Event/:UserCode', validateParams(schema.participantUserCodeSchema), asyncHandler(getParticipantByUserCode));
router.post('/add', validate(schema.participantSchema), asyncHandler(addParticipant));
router.post('/add/free', isAuthenticated, validate(schema.participantFreeSchema), asyncHandler(addParticipantFree));
router.delete('/remove', isAuthenticated, validate(schema.participantUserCodeSchema), asyncHandler(removeParticipant));
router.post('/payment', isAuthenticated, validate(schema.participantPaymentSchema), asyncHandler(addPayment));
router.post('/payment-reminders', isAuthenticated, asyncHandler(sendPaymentReminders));
router.post('/qr/validate', validate(schema.participantQRSchema), asyncHandler(validateQRCode));

export default router;
