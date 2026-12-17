import type { Request, Response } from 'express';
import formsService from '../services/forms.service.js';
import { AppError, NotFoundError } from '../errors.js';
import type { FormWithSubmissions, Form, FormField, FormSubmission } from '../types/forms.type.js';
import { sendFormSubmissionEmail } from '../emails/forms.email.js';
import { generateUniqueID } from '../helpers/general.helper.js';
import logger from '../helpers/logger.helper.js';
import { LogCategory } from '../types/logger.type.js';

// Get all forms
export const getForms = async (req: Request, res: Response) => {
	const forms: Form[] = await formsService.getForms();

	if (!forms) {
		throw new NotFoundError('No forms found');
	}

	res.status(200).json(forms);
};

// Get all forms with submissions
export const getFormsWithSubmissions = async (req: Request, res: Response) => {
	const forms: FormWithSubmissions[] = await formsService.getFormsWithSubmissions();

	if (!forms) {
		throw new NotFoundError('No forms found');
	}

	res.status(200).json(forms);
};

// Get a specific form by ID
export const getFormById = async (req: Request, res: Response) => {
	const formId = req.params.id as string;
	const form: FormWithSubmissions | null = await formsService.getFormById(formId);

	if (!form) {
		throw new NotFoundError(`Form with ID ${formId} not found`);
	}

	res.status(200).json(form);
};

// Create a form
export const createForm = async (req: Request, res: Response) => {
	const form: Form = {
		ID: generateUniqueID(),
		Name: req.body.Name,
		Fields: req.body.Fields as Record<string, FormField>,
		ErrorMessage: req.body.ErrorMessage,
		SuccessMessage: req.body.SuccessMessage,
		SubmitLabel: req.body.SubmitLabel,
		EmailAlert: req.body.EmailAlert,
	};

	const createdForm = await formsService.createForm(form);

	// Log the creation of the form
	logger.addLog(
		{
			Category: LogCategory.Forms,
			Action: 'Create Form',
			Description: `Form with ID ${createdForm.ID} created`,
			DeepInfo: { form: createdForm },
		},
		req,
	);

	res.status(201).json({ message: 'Form created successfully', form: createdForm });
};

// Update a form
export const updateForm = async (req: Request, res: Response) => {
	const form: Form = {
		ID: req.body.ID,
		Name: req.body.Name,
		Fields: req.body.Fields as Record<string, FormField>,
		ErrorMessage: req.body.ErrorMessage,
		SuccessMessage: req.body.SuccessMessage,
		SubmitLabel: req.body.SubmitLabel,
		EmailAlert: req.body.EmailAlert,
	};

	// Check if the form exists before updating
	const existingForm: FormWithSubmissions | null = await formsService.getFormById(form.ID);

	if (!existingForm) {
		throw new NotFoundError(`Form with ID ${form.ID} not found`);
	}

	// Update the form
	const updatedForm = await formsService.updateForm({
		...form,
		Submissions: existingForm.Submissions || {}, // Preserve existing submissions
	});
	logger.addLog(
		{
			Category: LogCategory.Forms,
			Action: 'Update Form',
			Description: `Form with ID ${updatedForm.ID} updated`,
			DeepInfo: { form: updatedForm },
		},
		req,
	);
	res.status(200).json({ message: 'Form updated successfully', form: updatedForm });
};

// Delete a form
export const deleteForm = async (req: Request, res: Response) => {
	const formId = req.params.id as string;
	await formsService.deleteForm(formId);

	logger.addLog(
		{
			Category: LogCategory.Forms,
			Action: 'Delete Form',
			Description: `Form with ID ${formId} deleted`,
			DeepInfo: {},
		},
		req,
	);

	res.status(200).json({ message: 'Form deleted successfully' });
};

// Get submissions for a specific form
export const getSubmissionsByFormId = async (req: Request, res: Response) => {
	const formId = req.params.id as string;
	const submissions: Record<string, FormSubmission> = await formsService.getSubmissionsByFormId(formId);

	res.status(200).json(submissions);
};

// Submit a form
export const submitForm = async (req: Request, res: Response) => {
	const formId = req.body.FormId as string;
	const values = req.body.Values as Record<string, string | number | boolean>;

	// Check if the form exists before submitting
	const existingForm: FormWithSubmissions | null = await formsService.getFormById(formId);

	if (!existingForm) {
		throw new NotFoundError(`Form with ID ${formId} not found`);
	}

	// Create a new submission
	const submission: FormSubmission = {
		ID: generateUniqueID(),
		FormId: formId,
		CreatedAt: new Date().toISOString(),
		Values: values,
		SubmittedAt: new Date(),
	};

	// Add the submission to the form's submissions
	await formsService.addSubmissionToForm(formId, submission);

	// If the form has email alerts enabled, send an email notification
	if (existingForm.EmailAlert?.Enabled) {
		sendFormSubmissionEmail(existingForm.EmailAlert.Recipient, existingForm, submission);
	}

	// Log the form submission
	logger.addLog(
		{
			Category: LogCategory.Forms,
			Action: 'Form Submission',
			Description: `New submission for form ${existingForm.Name}`,
			DeepInfo: { submission },
		},
		req,
	);

	res.status(201).json({ message: 'Form submission created successfully', submission });
};
