import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getForms, getFormById, createForm, updateForm, deleteForm, getSubmissionsByFormId, submitForm, getFormsWithSubmissions } from '../controllers/forms.controller.js';
import { isAuthenticated } from '../middleware/auth.js';
import { validate, validateParams } from '../middleware/validator.js';
import schema from '../validators/forms.validator.js';

const router: Router = Router();

// Routes
router.get('/', asyncHandler(getForms));
router.get('/with-submissions', isAuthenticated, asyncHandler(getFormsWithSubmissions));
router.get('/:id', validateParams(schema.idSchema), asyncHandler(getFormById));
router.post('/create', isAuthenticated, validate(schema.addFormSchema), asyncHandler(createForm));
router.post('/update', isAuthenticated, validate(schema.updateFormSchema), asyncHandler(updateForm));
router.delete('/delete/:id', isAuthenticated, validateParams(schema.idSchema), asyncHandler(deleteForm));
router.get('/submissions/:id', isAuthenticated, validateParams(schema.idSchema), asyncHandler(getSubmissionsByFormId));
router.post('/submissions/add', validate(schema.submitFormSchema), asyncHandler(submitForm));

export default router;
