import repo from '../repositories/forms.repository.js';
import type { FormWithSubmissions, Form, FormSubmission } from '../types/forms.type.js';

// Get all forms
const getForms = async (): Promise<Form[]> => {
	const forms: Record<string, FormWithSubmissions> = await repo.getForms();

	// Map the forms to exclude submissions
	const mappedForms: Form[] = Object.values(forms).map((form) => {
		const { Submissions, ...formWithoutSubmissions } = form;
		return formWithoutSubmissions;
	});

	return mappedForms;
};

// Get all forms with submissions
const getFormsWithSubmissions = async (): Promise<FormWithSubmissions[]> => {
	const forms: Record<string, FormWithSubmissions> = await repo.getForms();
	return Object.values(forms);
};

// Get a specific form by ID
const getFormById = async (formId: string): Promise<FormWithSubmissions | null> => {
	const form: FormWithSubmissions | null = await repo.getFormById(formId);
	return form;
};

// Create a form
const createForm = async (form: Form): Promise<Form> => {
	const createdForm = await repo.createForm(form);
	return createdForm;
};

// Update a form
const updateForm = async (form: FormWithSubmissions): Promise<FormWithSubmissions> => {
	const updatedForm = await repo.updateForm(form);
	return updatedForm;
};

// Delete a form
const deleteForm = async (formId: string): Promise<void> => {
	await repo.deleteForm(formId);
};

// Get submissions for a specific form
const getSubmissionsByFormId = async (formId: string): Promise<Record<string, FormSubmission>> => {
	const form: FormWithSubmissions | null = await repo.getFormById(formId);

	if (!form) {
		throw new Error(`Form with ID ${formId} not found`);
	}

	return form.Submissions;
};

// Add a submission to a specific form
const addSubmissionToForm = async (formId: string, submission: FormSubmission): Promise<FormSubmission> => {
	const sub: FormSubmission = await repo.addSubmissionToForm(formId, submission);
	return sub;
};

// Send email notification (dummy implementation)
const sendEmailNotification = async (recipient: string, form: FormWithSubmissions, submission: FormSubmission): Promise<void> => {
	// Implement email sending logic here using a library like nodemailer
	console.log(`Sending email to ${recipient} for form ${form.Name} with submission ID ${submission.ID}`);
};

export default {
	getForms,
	getFormsWithSubmissions,
	getFormById,
	createForm,
	updateForm,
	deleteForm,
	getSubmissionsByFormId,
	addSubmissionToForm,
};
