// src/tests/index.test.ts

import request from 'supertest';
import app, { server } from '../index.js';
import eventsService from '../services/events.service.js';
import { EventTypes } from '../types/events.type.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/events.service.js');
jest.mock('../repositories/events.repository.js');
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));

const mockedEventsService = eventsService as jest.Mocked<typeof eventsService>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };

// A payload that satisfies the full `eventSchema` used by the create route's
// validation middleware (Name, Type, ID, Date, MaxPlaces, AvailablePlaces, Price).
const validEventPayload = {
	Name: 'Summer Party',
	Type: EventTypes.QR,
	ID: 'event-1',
	Date: '2026-08-01',
	MaxPlaces: 100,
	AvailablePlaces: 100,
	Price: 10,
	StartDate: '',
	EndDate: '',
};

describe('Events API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/events', () => {
		it('should return all events', async () => {
			const events = [
				{ Name: 'Summer Party', StartDate: '', EndDate: '', AvailablePlaces: 100 },
				{ Name: 'BBQ', StartDate: '', EndDate: '', AvailablePlaces: 50 },
			];

			mockedEventsService.getEvents.mockResolvedValue(events as any);

			const response = await request(app).get('/api/events');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(events);
			expect(mockedEventsService.getEvents).toHaveBeenCalledTimes(1);
		});

		it('should return 404 when no events exist', async () => {
			mockedEventsService.getEvents.mockResolvedValue(null as any);

			const response = await request(app).get('/api/events');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No events found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedEventsService.getEvents.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/events');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/events/create', () => {
		it('should create an event', async () => {
			mockedEventsService.createEvent.mockResolvedValue(validEventPayload as any);

			const response = await request(app).post('/api/events/create').send(validEventPayload);

			expect(response.status).toBe(201);
			expect(response.body).toEqual(validEventPayload);
			expect(mockedEventsService.createEvent).toHaveBeenCalledWith(validEventPayload);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
			// addLog now also receives the Express `req` as a second argument (used to attach CreatedBy).
			expect(mockedLogger.addLog).toHaveBeenCalledWith(
				expect.objectContaining({
					Category: 'Events',
					Action: 'Create Event',
				}),
				expect.anything(),
			);
		});

		it('should return 400 when the payload fails validation', async () => {
			// Missing required fields such as Type, ID, Date, MaxPlaces, Price
			const invalidPayload = {
				Name: 'Summer Party',
				StartDate: '',
				EndDate: '',
				AvailablePlaces: 100,
			};

			const response = await request(app).post('/api/events/create').send(invalidPayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedEventsService.createEvent).not.toHaveBeenCalled();
		});

		it('should return 500 when creation fails', async () => {
			mockedEventsService.createEvent.mockResolvedValue(null as any);

			const response = await request(app).post('/api/events/create').send(validEventPayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Failed to create event',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedEventsService.createEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/events/create').send(validEventPayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('DELETE /api/events/remove', () => {
		it('should remove an event', async () => {
			const event = { Name: 'Summer Party' };
			mockedEventsService.getEvent.mockResolvedValue(event as any);
			mockedEventsService.removeEvent.mockResolvedValue(undefined as any);

			const response = await request(app).delete('/api/events/remove/Summer Party').send({});

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Event Summer Party removed successfully',
			});
			expect(mockedEventsService.getEvent).toHaveBeenCalledWith('Summer Party');
			expect(mockedEventsService.removeEvent).toHaveBeenCalledWith('Summer Party');
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		// Express's router won't even match `:name` against an empty path segment, so
		// `/remove/` never reaches validateParams at all — it 404s before the app's own
		// error handling gets involved. To actually exercise the *validation* 400 path
		// (eventNameSchema requires `name` to be at least 2 characters), use a 1-char name
		// that matches the route but fails the schema.
		it('should return 400 when the name fails validation (too short)', async () => {
			const response = await request(app).delete('/api/events/remove/a').send({});

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedEventsService.getEvent).not.toHaveBeenCalled();
			expect(mockedEventsService.removeEvent).not.toHaveBeenCalled();
		});

		it('should return 404 when event does not exist', async () => {
			mockedEventsService.getEvent.mockResolvedValue(null as any);

			const response = await request(app).delete('/api/events/remove/Unknown').send({});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Event with name Unknown not found',
			});
			expect(mockedEventsService.removeEvent).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedEventsService.getEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).delete('/api/events/remove/Summer Party').send({});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/events/start', () => {
		it('should start an event', async () => {
			const event = {
				Name: 'Summer Party',
				StartDate: '',
				EndDate: '',
			};

			mockedEventsService.getEvent.mockResolvedValue(event as any);
			mockedEventsService.updateEvent.mockResolvedValue(event as any);

			const response = await request(app).post('/api/events/start/Summer Party').send({});

			const today = new Date(new Date().setHours(2, 0, 0, 0)).toISOString().split('T')[0];

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Event Summer Party started successfully',
				StartDate: today,
			});
			expect(mockedEventsService.getEvent).toHaveBeenCalledWith('Summer Party');
			expect(mockedEventsService.updateEvent).toHaveBeenCalledWith('Summer Party', expect.objectContaining({ StartDate: today }));
		});

		it('should clear a stale EndDate that is already in the past', async () => {
			const event = {
				Name: 'Summer Party',
				StartDate: '',
				EndDate: '2000-01-01',
			};

			mockedEventsService.getEvent.mockResolvedValue(event as any);
			mockedEventsService.updateEvent.mockResolvedValue(event as any);

			await request(app).post('/api/events/start/Summer Party').send({});

			expect(mockedEventsService.updateEvent).toHaveBeenCalledWith('Summer Party', expect.objectContaining({ EndDate: '' }));
		});

		it('should return 400 when the name fails validation (too short)', async () => {
			const response = await request(app).post('/api/events/start/a').send({});

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedEventsService.getEvent).not.toHaveBeenCalled();
		});

		it('should return 404 when event is missing', async () => {
			mockedEventsService.getEvent.mockResolvedValue(null as any);

			const response = await request(app).post('/api/events/start/Unknown').send({});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Event with name Unknown not found',
			});
			expect(mockedEventsService.updateEvent).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedEventsService.getEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/events/start/Summer Party').send({});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/events/end', () => {
		it('should end an event', async () => {
			const event = {
				Name: 'Summer Party',
				StartDate: '',
				EndDate: '',
			};

			mockedEventsService.getEvent.mockResolvedValue(event as any);
			mockedEventsService.updateEvent.mockResolvedValue(event as any);

			const response = await request(app).post('/api/events/end/Summer Party').send({});

			const today = new Date(new Date().setHours(2, 0, 0, 0)).toISOString().split('T')[0];

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Event Summer Party ended successfully',
				EndDate: today,
			});
			expect(mockedEventsService.getEvent).toHaveBeenCalledWith('Summer Party');
			expect(mockedEventsService.updateEvent).toHaveBeenCalledWith('Summer Party', expect.objectContaining({ EndDate: today }));
		});

		it('should clear a StartDate that is still in the future', async () => {
			const farFuture = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
			const event = {
				Name: 'Summer Party',
				StartDate: farFuture,
				EndDate: '',
			};

			mockedEventsService.getEvent.mockResolvedValue(event as any);
			mockedEventsService.updateEvent.mockResolvedValue(event as any);

			await request(app).post('/api/events/end/Summer Party').send({});

			expect(mockedEventsService.updateEvent).toHaveBeenCalledWith('Summer Party', expect.objectContaining({ StartDate: '' }));
		});

		it('should return 400 when the name fails validation (too short)', async () => {
			const response = await request(app).post('/api/events/end/a').send({});

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedEventsService.getEvent).not.toHaveBeenCalled();
		});

		it('should return 404 when event is missing', async () => {
			mockedEventsService.getEvent.mockResolvedValue(null as any);

			const response = await request(app).post('/api/events/end/Unknown').send({});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Event with name Unknown not found',
			});
			expect(mockedEventsService.updateEvent).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedEventsService.getEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/events/end/Summer Party').send({});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
