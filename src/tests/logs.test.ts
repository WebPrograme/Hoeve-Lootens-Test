// src/tests/logs.test.ts

import request from 'supertest';
import app, { server } from '../index.js';
import logsService from '../services/logs.service.js';

jest.mock('../services/logs.service.js');
jest.mock('../middleware/auth.js', () => {
	const { UnauthorizedError } = jest.requireActual('../errors.js');
	return {
		isAuthenticated: (req: any, res: any, next: any) =>
			req.headers.authorization === 'Bearer valid-token' ? next() : next(new UnauthorizedError('No token provided')),
		checkEmail: () => true,
	};
});

const mockedLogs = logsService as jest.Mocked<typeof logsService>;

const AUTH = { Authorization: 'Bearer valid-token' };

const logs: any[] = [
	{ id: 'log-2', Action: 'Second' },
	{ id: 'log-1', Action: 'First' },
];

describe('Logs API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/logs', () => {
		it('returns the logs and the total count', async () => {
			mockedLogs.getLogs.mockResolvedValue(logs as any);
			mockedLogs.getLogCount.mockResolvedValue(42 as any);

			const response = await request(app).get('/api/logs?page=0').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ logs, totalCount: 42 });
			expect(mockedLogs.getLogs).toHaveBeenCalledWith(0, 50); // default count
		});

		it('passes a custom count through', async () => {
			mockedLogs.getLogs.mockResolvedValue(logs as any);
			mockedLogs.getLogCount.mockResolvedValue(2 as any);

			await request(app).get('/api/logs?page=2&count=10').set(AUTH);

			expect(mockedLogs.getLogs).toHaveBeenCalledWith(2, 10);
		});

		it('returns 404 when there are no logs', async () => {
			mockedLogs.getLogs.mockResolvedValue(null as any);
			mockedLogs.getLogCount.mockResolvedValue(0 as any);

			const response = await request(app).get('/api/logs?page=0').set(AUTH);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'No logs found' });
		});

		it.each(['', '?page=-1', '?page=abc'])('returns 400 for query "%s"', async (query) => {
			const response = await request(app).get(`/api/logs${query}`).set(AUTH);

			expect(response.status).toBe(400);
			expect(mockedLogs.getLogs).not.toHaveBeenCalled();
		});

		it('returns 500 when the service throws', async () => {
			mockedLogs.getLogs.mockRejectedValue(new Error('db down'));
			mockedLogs.getLogCount.mockResolvedValue(0 as any);

			const response = await request(app).get('/api/logs?page=0').set(AUTH);

			expect(response.status).toBe(500);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).get('/api/logs?page=0');

			expect(response.status).toBe(401);
			expect(mockedLogs.getLogs).not.toHaveBeenCalled();
		});
	});

	describe('DELETE /api/logs/:id', () => {
		it('deletes the log', async () => {
			mockedLogs.deleteLog.mockResolvedValue(true as any);

			const response = await request(app).delete('/api/logs/log-1').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Log with id log-1 deleted successfully' });
			expect(mockedLogs.deleteLog).toHaveBeenCalledWith('log-1');
		});

		it('returns 404 when the log does not exist', async () => {
			mockedLogs.deleteLog.mockResolvedValue(null as any);

			const response = await request(app).delete('/api/logs/log-9').set(AUTH);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'No log found with id log-9' });
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).delete('/api/logs/log-1');

			expect(response.status).toBe(401);
			expect(mockedLogs.deleteLog).not.toHaveBeenCalled();
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
