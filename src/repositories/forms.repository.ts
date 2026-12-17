import { db } from '../configs/firebase.js';
import type { FormWithSubmissions, Form, FormSubmission } from '../types/forms.type.js';

// Get all forms
const getForms = async (): Promise<Record<string, FormWithSubmissions>> => {
	const forms = await db.ref('Forms').get();
	return forms.val() || {};
};

// Get a specific form by ID
const getFormById = async (formId: string): Promise<FormWithSubmissions | null> => {
	const form = await db.ref(`Forms/${formId}`).get();
	return form.exists() ? form.val() : null;
};

// Create a form
const createForm = async (form: Form): Promise<Form> => {
	await db.ref(`Forms/${form.ID}`).set(form);
	return form;
};

// Update a form
const updateForm = async (form: FormWithSubmissions): Promise<FormWithSubmissions> => {
	await db.ref(`Forms/${form.ID}`).set(form);
	return form;
};

// Delete a form
const deleteForm = async (formId: string): Promise<void> => {
	await db.ref(`Forms/${formId}`).remove();
};

// Add a submission to a specific form
const addSubmissionToForm = async (formId: string, submission: FormSubmission): Promise<FormSubmission> => {
	await db.ref(`Forms/${formId}/Submissions/${submission.ID}`).set(submission);
	return submission;
};

export default {
	getForms,
	getFormById,
	createForm,
	updateForm,
	deleteForm,
	addSubmissionToForm,
};
