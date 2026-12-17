import { Router } from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate, validateParams, validateQuery } from '../middleware/validator.js';
import { createQr, callback, getPayments, getIBAN } from '../controllers/bancontact.controller.js';
import schema from '../validators/bancontact.validator.js';

const router: Router = Router();

// Payments, for every purpose: /create-qr/events, /create-qr/table-ordering, /callback/events, ...
router.post('/create-qr/:purpose', validateParams(schema.purposeParamsSchema), asyncHandler(createQr));
router.post('/callback/:purpose', validateParams(schema.purposeParamsSchema), validate(schema.callbackSchema), asyncHandler(callback));

// Admin
router.get('/payments', isAuthenticated, validateQuery(schema.paymentsQuerySchema), asyncHandler(getPayments));
router.get('/iban/:paymentnumber', isAuthenticated, validateParams(schema.ibanParamsSchema), asyncHandler(getIBAN));

export default router;
