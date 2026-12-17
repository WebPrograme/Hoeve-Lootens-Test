import { Router } from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getSendedEmailById, getSendedEmails, getTemplates, editTemplate, resendEmail } from '../controllers/emails.controller.js';
import { validate, validateParams, validateQuery } from '../middleware/validator.js';
import { sendedEmailSchema, sendedEmailByIdSchema, editTemplateSchema, resendEmailSchema } from '../validators/emails.validator.js';

const router: Router = Router();

router.get('/sended', isAuthenticated, validateQuery(sendedEmailSchema), asyncHandler(getSendedEmails));
router.get('/sended/:id', isAuthenticated, validateParams(sendedEmailByIdSchema), asyncHandler(getSendedEmailById));
router.get('/templates', isAuthenticated, asyncHandler(getTemplates));
router.post('/templates/edit', isAuthenticated, validate(editTemplateSchema), asyncHandler(editTemplate));
router.post('/resend', isAuthenticated, validate(resendEmailSchema), asyncHandler(resendEmail));

export default router;
