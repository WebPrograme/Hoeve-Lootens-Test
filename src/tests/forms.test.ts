// src/tests/forms.test.ts

import request from 'supertest';
import app from '../index.js';
import { server } from '../index.js';
import formsService from '../services/forms.service.js';
import { sendFormSubmissionEmail } from '../emails/forms.email.js';
import type { Form, FormWithSubmissions } from '../types/forms.type.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/forms.service.js');
jest.mock('../emails/forms.email.js', () => ({
	sendFormSubmissionEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));

const mockedFormsService = formsService as jest.Mocked<typeof formsService>;
const mockedSendFormSubmissionEmail = sendFormSubmissionEmail as jest.MockedFunction<typeof sendFormSubmissionEmail>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };

// generateUniqueID (Date.now + Math.random) is used for both new forms and new submissions.
// Pin the underlying primitives instead of mocking the helper module directly, so the real
// implementation runs but produces a deterministic value.
const FIXED_ID = '0-0';

// Fields is a keyed Record now (not an array) — the key is arbitrary, distinct from `Name`.
const validFormPayload = {
	Name: 'Contact us',
	Fields: {
		email: { Name: 'email', Type: 'email', Label: 'Email' },
		message: { Name: 'message', Type: 'textarea', Label: 'Message', Placeholder: 'Type here...' },
	},
	SubmitLabel: 'Send',
	SuccessMessage: 'Thanks for reaching out!',
	ErrorMessage: 'Something went wrong.',
};

const formWithSubmissions = (overrides: Partial<FormWithSubmissions> = {}): FormWithSubmissions => ({
	ID: 'f-1',
	Name: 'Contact us',
	Fields: {},
	SubmitLabel: 'Send',
	SuccessMessage: 'Ok',
	ErrorMessage: 'Nope',
	Submissions: {},
	...overrides,
});

describe('Forms API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
		jest.spyOn(Date, 'now').mockReturnValue(0);
		jest.spyOn(Math, 'random').mockReturnValue(0);
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/forms', () => {
		it('should return all forms', async () => {
			const forms: Form[] = [{ ID: 'f-1', Name: 'Contact us', Fields: {}, SubmitLabel: 'Send', SuccessMessage: 'Ok', ErrorMessage: 'Nope' }];
			mockedFormsService.getForms.mockResolvedValue(forms);

			const response = await request(app).get('/api/forms');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(forms);
			expect(mockedFormsService.getForms).toHaveBeenCalledTimes(1);
		});

		it('should return 404 when no forms exist', async () => {
			mockedFormsService.getForms.mockResolvedValue(null as any);

			const response = await request(app).get('/api/forms');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'No forms found' });
		});

		it('should return 500 when service throws', async () => {
			mockedFormsService.getForms.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/forms');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('GET /api/forms/:id', () => {
		it('should return a form by ID (FormWithSubmissions object directly, no ID-keyed wrapper)', async () => {
			const form = formWithSubmissions();
			mockedFormsService.getFormById.mockResolvedValue(form);

			const response = await request(app).get('/api/forms/f-1');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(JSON.parse(JSON.stringify(form)));
			expect(mockedFormsService.getFormById).toHaveBeenCalledWith('f-1');
		});

		it('should return 404 when the form does not exist', async () => {
			mockedFormsService.getFormById.mockResolvedValue(null);

			const response = await request(app).get('/api/forms/unknown');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Form with ID unknown not found' });
		});

		it('should return 500 when service throws', async () => {
			mockedFormsService.getFormById.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/forms/f-1');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/forms/create', () => {
		it('should create a form with a generated ID and log it', async () => {
			mockedFormsService.createForm.mockImplementation(async (form) => form);

			const response = await request(app).post('/api/forms/create').send(validFormPayload);

			expect(response.status).toBe(201);
			expect(response.body).toEqual({
				message: 'Form created successfully',
				form: { ID: FIXED_ID, ...validFormPayload },
			});
			expect(mockedFormsService.createForm).toHaveBeenCalledWith(expect.objectContaining({ ID: FIXED_ID }));
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Category: 'Forms', Action: 'Create Form' }), expect.anything());
		});

		it('should accept an optional EmailAlert block', async () => {
			mockedFormsService.createForm.mockImplementation(async (form) => form);
			const payloadWithAlert = { ...validFormPayload, EmailAlert: { Enabled: true, Recipient: 'admin@example.com' } };

			const response = await request(app).post('/api/forms/create').send(payloadWithAlert);

			expect(response.status).toBe(201);
			expect(response.body.form.EmailAlert).toEqual({ Enabled: true, Recipient: 'admin@example.com' });
		});

		it('should return 400 when EmailAlert.Recipient is not a valid email', async () => {
			const response = await request(app)
				.post('/api/forms/create')
				.send({ ...validFormPayload, EmailAlert: { Enabled: true, Recipient: 'not-an-email' } });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedFormsService.createForm).not.toHaveBeenCalled();
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/forms/create').send({ Name: 'Contact us' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedFormsService.createForm).not.toHaveBeenCalled();
		});

		it('should return 400 when a field has an invalid Type', async () => {
			const response = await request(app)
				.post('/api/forms/create')
				.send({ ...validFormPayload, Fields: { x: { Name: 'x', Type: 'not-a-type', Label: 'X', Required: true } } });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
		});

		it('should return 500 when service throws', async () => {
			mockedFormsService.createForm.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/forms/create').send(validFormPayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/forms/update', () => {
		const updatePayload = { ID: 'f-1', ...validFormPayload };

		it('should update an existing form and preserve its existing submissions', async () => {
			const existingSubmissions = { 's-1': { ID: 's-1', FormId: 'f-1', Values: {}, SubmittedAt: new Date('2026-07-01') } };
			mockedFormsService.getFormById.mockResolvedValue(formWithSubmissions({ Submissions: existingSubmissions as any }));
			mockedFormsService.updateForm.mockImplementation(async (form) => form);

			const response = await request(app).post('/api/forms/update').send(updatePayload);

			expect(response.status).toBe(200);
			expect(response.body.message).toBe('Form updated successfully');
			expect(mockedFormsService.updateForm).toHaveBeenCalledWith(expect.objectContaining({ ID: 'f-1', Submissions: existingSubmissions }));
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Category: 'Forms', Action: 'Update Form' }), expect.anything());
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/forms/update').send({ ID: 'f-1' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedFormsService.getFormById).not.toHaveBeenCalled();
		});

		it('should return 404 when the form does not exist', async () => {
			mockedFormsService.getFormById.mockResolvedValue(null);

			const response = await request(app).post('/api/forms/update').send(updatePayload);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Form with ID f-1 not found' });
			expect(mockedFormsService.updateForm).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedFormsService.getFormById.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/forms/update').send(updatePayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('DELETE /api/forms/delete/:id', () => {
		it('should delete a form and log it', async () => {
			mockedFormsService.deleteForm.mockResolvedValue(undefined);

			const response = await request(app).delete('/api/forms/delete/f-1');

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Form deleted successfully' });
			expect(mockedFormsService.deleteForm).toHaveBeenCalledWith('f-1');
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Category: 'Forms', Action: 'Delete Form' }), expect.anything());
		});

		it('should return 500 when service throws', async () => {
			mockedFormsService.deleteForm.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).delete('/api/forms/delete/f-1');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});

		// NOTE: deleteForm still never checks whether the form actually exists before deleting —
		// there is no getFormById lookup or NotFoundError here, unlike updateForm/submitForm.
		it('returns 200 even for an ID that does not exist (no existence check)', async () => {
			mockedFormsService.deleteForm.mockResolvedValue(undefined);

			const response = await request(app).delete('/api/forms/delete/does-not-exist');

			expect(response.status).toBe(200);
			expect(mockedFormsService.deleteForm).toHaveBeenCalledWith('does-not-exist');
		});
	});

	describe('GET /api/forms/submissions/:id', () => {
		it('should return submissions for a form as a keyed Record', async () => {
			const submissions = { 's-1': { ID: 's-1', FormId: 'f-1', Values: { email: 'a@b.com' }, SubmittedAt: new Date('2026-07-01') } };
			mockedFormsService.getSubmissionsByFormId.mockResolvedValue(submissions as any);

			const response = await request(app).get('/api/forms/submissions/f-1');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(JSON.parse(JSON.stringify(submissions)));
			expect(mockedFormsService.getSubmissionsByFormId).toHaveBeenCalledWith('f-1');
		});

		it('should return an empty object when the form has no submissions', async () => {
			mockedFormsService.getSubmissionsByFormId.mockResolvedValue({});

			const response = await request(app).get('/api/forms/submissions/f-1');

			expect(response.status).toBe(200);
			expect(response.body).toEqual({});
		});

		// NOTE: the service throws a plain `Error` (not NotFoundError) when the form is missing,
		// so this route surfaces a generic 500 instead of a 404 — unlike getFormById/updateForm/submitForm.
		it('returns 500 (not 404) when the underlying form does not exist', async () => {
			mockedFormsService.getSubmissionsByFormId.mockRejectedValue(new Error('Form with ID unknown not found'));

			const response = await request(app).get('/api/forms/submissions/unknown');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/forms/submissions/add', () => {
		const submitPayload = {
			FormId: 'f-1',
			Values: { email: 'jane@example.com', message: 'Hello there' },
		};

		it('should create a submission with a generated ID, stored as a proper Name->Value record', async () => {
			mockedFormsService.getFormById.mockResolvedValue(formWithSubmissions());
			mockedFormsService.addSubmissionToForm.mockImplementation(async (formId, submission) => submission);

			const response = await request(app).post('/api/forms/submissions/add').send(submitPayload);

			expect(response.status).toBe(201);
			expect(response.body.message).toBe('Form submission created successfully');
			expect(response.body.submission.ID).toBe(FIXED_ID);
			expect(response.body.submission.FormId).toBe('f-1');
			expect(response.body.submission.Values).toEqual(submitPayload.Values);
			expect(mockedFormsService.addSubmissionToForm).toHaveBeenCalledWith('f-1', expect.objectContaining({ ID: FIXED_ID, FormId: 'f-1', Values: submitPayload.Values }));
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Category: 'Forms', Action: 'Form Submission' }), expect.anything());
		});

		it('should send an email alert when the form has EmailAlert.Enabled = true', async () => {
			const form = formWithSubmissions({ EmailAlert: { Enabled: true, Recipient: 'admin@example.com' } });
			mockedFormsService.getFormById.mockResolvedValue(form);
			mockedFormsService.addSubmissionToForm.mockImplementation(async (formId, submission) => submission);

			await request(app).post('/api/forms/submissions/add').send(submitPayload);

			expect(mockedSendFormSubmissionEmail).toHaveBeenCalledWith('admin@example.com', form, expect.objectContaining({ FormId: 'f-1' }));
		});

		it('should NOT send an email when EmailAlert is absent', async () => {
			mockedFormsService.getFormById.mockResolvedValue(formWithSubmissions());
			mockedFormsService.addSubmissionToForm.mockImplementation(async (formId, submission) => submission);

			await request(app).post('/api/forms/submissions/add').send(submitPayload);

			expect(mockedSendFormSubmissionEmail).not.toHaveBeenCalled();
		});

		it('should NOT send an email when EmailAlert.Enabled is false', async () => {
			mockedFormsService.getFormById.mockResolvedValue(formWithSubmissions({ EmailAlert: { Enabled: false, Recipient: 'admin@example.com' } }));
			mockedFormsService.addSubmissionToForm.mockImplementation(async (formId, submission) => submission);

			await request(app).post('/api/forms/submissions/add').send(submitPayload);

			expect(mockedSendFormSubmissionEmail).not.toHaveBeenCalled();
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/forms/submissions/add').send({ FormId: 'f-1' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedFormsService.getFormById).not.toHaveBeenCalled();
		});

		it('should return 404 when the form does not exist', async () => {
			mockedFormsService.getFormById.mockResolvedValue(null);

			const response = await request(app).post('/api/forms/submissions/add').send(submitPayload);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Form with ID f-1 not found' });
			expect(mockedFormsService.addSubmissionToForm).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedFormsService.getFormById.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/forms/submissions/add').send(submitPayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
