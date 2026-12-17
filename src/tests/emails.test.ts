// src/tests/emails.test.ts

import request from 'supertest';
import app, { server } from '../index.js';
import emailsService from '../services/emails.service.js';

jest.mock('../services/emails.service.js');
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));

const mockedEmailsService = emailsService as jest.Mocked<typeof emailsService>;

describe('Emails API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	afterAll(() => {
		server.close();
	});

	describe('GET /api/emails/sended', () => {
		it('should return all sent emails', async () => {
			const emails = [
				{ ID: '1', Subject: 'Hello' },
				{ ID: '2', Subject: 'Newsletter' },
			];

			mockedEmailsService.getSendedEmails.mockResolvedValue(emails as any);

			const response = await request(app).get('/api/emails/sended').query({ offset: 0, count: 10 });

			expect(response.status).toBe(200);
			expect(response.body).toEqual(emails);
			expect(mockedEmailsService.getSendedEmails).toHaveBeenCalledWith(0, 10);
		});

		it('should return 404 when no sent emails exist', async () => {
			mockedEmailsService.getSendedEmails.mockResolvedValue(null as any);

			const response = await request(app).get('/api/emails/sended').query({ offset: 0, count: 10 });

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No sended emails found',
			});
		});

		it('should return 400 for invalid query parameters', async () => {
			const response = await request(app).get('/api/emails/sended').query({ offset: 'abc', count: 'xyz' });

			expect(response.status).toBe(400);
			expect(response.body.success).toBe(false);
			expect(mockedEmailsService.getSendedEmails).not.toHaveBeenCalled();
		});

		it('should return 500 when the service throws', async () => {
			mockedEmailsService.getSendedEmails.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/emails/sended').query({ offset: 0, count: 10 });

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('GET /api/emails/sended/:id', () => {
		it('should return a sent email by id', async () => {
			const email = {
				ID: 'email-1',
				Subject: 'Welcome',
			};

			mockedEmailsService.getSendedEmailById.mockResolvedValue(email as any);

			const response = await request(app).get('/api/emails/sended/123e4567-e89b-12d3-a456-426614174000');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(email);
			expect(mockedEmailsService.getSendedEmailById).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174000');
		});

		it('should return 404 when email is not found', async () => {
			mockedEmailsService.getSendedEmailById.mockResolvedValue(null as any);

			const response = await request(app).get('/api/emails/sended/123e4567-e89b-12d3-a456-426614174000');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No sended email found with id 123e4567-e89b-12d3-a456-426614174000',
			});
		});

		it('should return 500 when the service throws', async () => {
			mockedEmailsService.getSendedEmailById.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/emails/sended/123e4567-e89b-12d3-a456-426614174000');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('GET /api/emails/templates', () => {
		it('should return all templates', async () => {
			const templates = [{ TemplateName: 'Welcome' }, { TemplateName: 'Reminder' }];

			mockedEmailsService.getTemplates.mockResolvedValue(templates as any);

			const response = await request(app).get('/api/emails/templates');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(templates);
		});

		it('should return 404 when no templates exist', async () => {
			mockedEmailsService.getTemplates.mockResolvedValue(null as any);

			const response = await request(app).get('/api/emails/templates');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No templates found',
			});
		});

		it('should return 500 when the service throws', async () => {
			mockedEmailsService.getTemplates.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/emails/templates');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/emails/templates/edit', () => {
		const payload = {
			TemplateName: 'Welcome',
			Template: {
				Name: 'Welcome',
				Subject: 'Welcome to our service',
				HtmlBody: '<h1>Welcome!</h1>',
				LayoutTemplate: 'Basic',
			},
		};

		it('should edit a template', async () => {
			mockedEmailsService.editTemplate.mockResolvedValue(payload as any);

			const response = await request(app).post('/api/emails/templates/edit').send(payload);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Template Welcome updated successfully',
				updatedTemplate: payload,
			});

			expect(mockedEmailsService.editTemplate).toHaveBeenCalledWith(payload);
		});

		it('should return 400 for an invalid payload', async () => {
			const response = await request(app).post('/api/emails/templates/edit').send({});

			expect(response.status).toBe(400);
			expect(response.body.success).toBe(false);

			expect(mockedEmailsService.editTemplate).not.toHaveBeenCalled();
		});

		it('should return 404 when template does not exist', async () => {
			mockedEmailsService.editTemplate.mockResolvedValue(null as any);

			const response = await request(app).post('/api/emails/templates/edit').send(payload);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No template found with name Welcome',
			});
		});

		it('should return 500 when the service throws', async () => {
			mockedEmailsService.editTemplate.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/emails/templates/edit').send(payload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/emails/resend', () => {
		const payload = {
			HTML: '<p>Hello</p>',
			Subject: 'Welcome',
			Tag: 'newsletter',
			NewEmail: 'test@example.com',
		};

		it('should resend an email', async () => {
			mockedEmailsService.resendEmail.mockResolvedValue(undefined);

			const response = await request(app).post('/api/emails/resend').send(payload);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Email resend successfully',
			});

			expect(mockedEmailsService.resendEmail).toHaveBeenCalledWith(payload.HTML, payload.Subject, payload.Tag, payload.NewEmail);
		});

		it('should return 400 for an invalid payload', async () => {
			const response = await request(app).post('/api/emails/resend').send({});

			expect(response.status).toBe(400);
			expect(response.body.success).toBe(false);

			expect(mockedEmailsService.resendEmail).not.toHaveBeenCalled();
		});

		it('should return 500 when the service throws', async () => {
			mockedEmailsService.resendEmail.mockRejectedValue(new Error('SMTP failed'));

			const response = await request(app).post('/api/emails/resend').send(payload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});
});

afterAll(() => {
	server.close();
});
