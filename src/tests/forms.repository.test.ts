// src/tests/forms.repository.test.ts

import repo from '../repositories/forms.repository.js';
import { db } from '../configs/firebase.js';
import type { Form, FormWithSubmissions, FormSubmission } from '../types/forms.type.js';

jest.mock('../configs/firebase.js', () => ({
	db: { ref: jest.fn() },
}));

const mockedRef = db.ref as jest.Mock;

const form: Form = {
	ID: 'form-1',
	Name: 'Contact',
	Fields: {},
	SubmitLabel: 'Send',
	SuccessMessage: 'Thanks',
	ErrorMessage: 'Oops',
};

const formWithSubmissions: FormWithSubmissions = { ...form, Submissions: {} };

const submission: FormSubmission = {
	ID: 'sub-1',
	FormId: 'form-1',
	CreatedAt: '2026-01-01',
	Values: { Name: 'Jane' },
	SubmittedAt: new Date('2026-01-01'),
};

describe('forms.repository', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	describe('getForms', () => {
		it('returns the value at the Forms ref', async () => {
			mockedRef.mockReturnValue({ get: jest.fn().mockResolvedValue({ val: () => ({ 'form-1': formWithSubmissions }) }) });

			const result = await repo.getForms();

			expect(mockedRef).toHaveBeenCalledWith('Forms');
			expect(result).toEqual({ 'form-1': formWithSubmissions });
		});

		it('returns {} when there are no forms', async () => {
			mockedRef.mockReturnValue({ get: jest.fn().mockResolvedValue({ val: () => null }) });

			const result = await repo.getForms();

			expect(result).toEqual({});
		});
	});

	describe('getFormById', () => {
		it('returns the form value when it exists', async () => {
			mockedRef.mockReturnValue({
				get: jest.fn().mockResolvedValue({ exists: () => true, val: () => formWithSubmissions }),
			});

			const result = await repo.getFormById('form-1');

			expect(mockedRef).toHaveBeenCalledWith('Forms/form-1');
			expect(result).toEqual(formWithSubmissions);
		});

		it('returns null when the form does not exist', async () => {
			mockedRef.mockReturnValue({ get: jest.fn().mockResolvedValue({ exists: () => false, val: () => null }) });

			const result = await repo.getFormById('missing');

			expect(result).toBeNull();
		});
	});

	describe('createForm', () => {
		it('sets the form at Forms/{ID} and returns it', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ set });

			const result = await repo.createForm(form);

			expect(mockedRef).toHaveBeenCalledWith('Forms/form-1');
			expect(set).toHaveBeenCalledWith(form);
			expect(result).toBe(form);
		});
	});

	describe('updateForm', () => {
		it('sets the whole form (including Submissions) at Forms/{ID}', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ set });

			const result = await repo.updateForm(formWithSubmissions);

			expect(mockedRef).toHaveBeenCalledWith('Forms/form-1');
			expect(set).toHaveBeenCalledWith(formWithSubmissions);
			expect(result).toBe(formWithSubmissions);
		});
	});

	describe('deleteForm', () => {
		it('removes the form at Forms/{ID}', async () => {
			const remove = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ remove });

			await repo.deleteForm('form-1');

			expect(mockedRef).toHaveBeenCalledWith('Forms/form-1');
			expect(remove).toHaveBeenCalledTimes(1);
		});
	});

	describe('addSubmissionToForm', () => {
		it('sets the submission at Forms/{formId}/Submissions/{submission.ID} and returns it', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ set });

			const result = await repo.addSubmissionToForm('form-1', submission);

			expect(mockedRef).toHaveBeenCalledWith('Forms/form-1/Submissions/sub-1');
			expect(set).toHaveBeenCalledWith(submission);
			expect(result).toBe(submission);
		});
	});
});
