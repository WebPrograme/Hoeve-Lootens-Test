// src/tests/volunteers.test.ts
//
// These are controller/route-level tests: volunteersService is fully mocked, so they
// verify routing, validation, and the business logic that lives in the controller itself
// (merging shifts, throwing on overlap, checking capacity, transfer rules).
// The real overlap-detection MATH is covered separately in volunteers.service.test.ts,
// which exercises volunteersService.getOverlappingShifts unmocked.

import request from 'supertest';
import app, { server } from '../index.js';
import volunteersService from '../services/volunteers.service.js';
import { sendVolunteerEmail, sendTransferEmail } from '../emails/volunteers.email.js';
import type { Shift, Volunteer } from '../types/volunteers.type.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/volunteers.service.js');
jest.mock('../emails/volunteers.email.js', () => ({
	sendVolunteerEmail: jest.fn().mockResolvedValue(undefined),
	sendTransferEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));

const mockedVolunteersService = volunteersService as jest.Mocked<typeof volunteersService>;
const mockedSendVolunteerEmail = sendVolunteerEmail as jest.MockedFunction<typeof sendVolunteerEmail>;
const mockedSendTransferEmail = sendTransferEmail as jest.MockedFunction<typeof sendTransferEmail>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };

const volunteer: Volunteer = {
	FirstName: 'Jane',
	LastName: 'Doe',
	Email: 'jane@example.com',
	Address: 'Main street 1',
	Phone: '0470000000',
};

const secondVolunteer: Volunteer = {
	FirstName: 'John',
	LastName: 'Smith',
	Email: 'john@example.com',
	Address: 'Main street 2',
	Phone: '0470000001',
};

describe('Volunteers API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/volunteers', () => {
		it('should return all volunteers', async () => {
			const volunteers = { Saturday: { Tasks: {}, StartDate: '', EndDate: '' } };
			mockedVolunteersService.getVolunteers.mockResolvedValue(volunteers as any);

			const response = await request(app).get('/api/volunteers');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(volunteers);
		});

		it('should return 404 when no volunteers exist', async () => {
			mockedVolunteersService.getVolunteers.mockResolvedValue(null as any);

			const response = await request(app).get('/api/volunteers');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No volunteers found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedVolunteersService.getVolunteers.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/volunteers');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('GET /api/volunteers/public', () => {
		const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
		const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

		it('should strip sensitive data and only expose volunteer counts', async () => {
			const volunteers = {
				Saturday: {
					StartDate: yesterday,
					EndDate: tomorrow,
					Tasks: {
						BBQ: {
							'08:00 - 10:00': {
								MaxVolunteers: 3,
								Timespan: '08:00 - 10:00',
								Volunteers: { 'Jane Doe': volunteer, 'John Smith': secondVolunteer },
							},
						},
					},
				},
			};
			mockedVolunteersService.getVolunteers.mockResolvedValue(volunteers as any);

			const response = await request(app).get('/api/volunteers/public');

			expect(response.status).toBe(200);
			expect(response.body.Saturday.Tasks.BBQ['08:00 - 10:00']).toEqual({
				MaxVolunteers: 3,
				Volunteers: 2,
			});
		});

		it('should exclude days outside their StartDate/EndDate window', async () => {
			const volunteers = {
				PastDay: {
					StartDate: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
					EndDate: yesterday,
					Tasks: {
						BBQ: {
							'08:00 - 10:00': { MaxVolunteers: 3, Timespan: '08:00 - 10:00', Volunteers: {} },
						},
					},
				},
				ActiveDay: {
					StartDate: yesterday,
					EndDate: tomorrow,
					Tasks: {
						BBQ: {
							'08:00 - 10:00': { MaxVolunteers: 3, Timespan: '08:00 - 10:00', Volunteers: {} },
						},
					},
				},
			};
			mockedVolunteersService.getVolunteers.mockResolvedValue(volunteers as any);

			const response = await request(app).get('/api/volunteers/public');

			expect(response.status).toBe(200);
			expect(response.body).not.toHaveProperty('PastDay');
			expect(response.body).toHaveProperty('ActiveDay');
		});

		it('should return 404 when no volunteers exist', async () => {
			mockedVolunteersService.getVolunteers.mockResolvedValue(null as any);

			const response = await request(app).get('/api/volunteers/public');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No volunteers found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedVolunteersService.getVolunteers.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/volunteers/public');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('DELETE /api/volunteers/remove/task', () => {
		it('should remove a task', async () => {
			mockedVolunteersService.removeTask.mockResolvedValue(true as any);

			const response = await request(app).delete('/api/volunteers/remove/task').send({
				Day: 'Saturday',
				TaskName: 'BBQ',
			});

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Task BBQ on day Saturday removed successfully' });
			expect(mockedVolunteersService.removeTask).toHaveBeenCalledWith('Saturday', 'BBQ');
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).delete('/api/volunteers/remove/task').send({ Day: 'Saturday' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedVolunteersService.removeTask).not.toHaveBeenCalled();
		});

		it('should return 404 when the task does not exist', async () => {
			mockedVolunteersService.removeTask.mockResolvedValue(null as any);

			const response = await request(app).delete('/api/volunteers/remove/task').send({
				Day: 'Saturday',
				TaskName: 'Unknown',
			});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Task Unknown on day Saturday not found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedVolunteersService.removeTask.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).delete('/api/volunteers/remove/task').send({
				Day: 'Saturday',
				TaskName: 'BBQ',
			});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/volunteers/add/shift', () => {
		it('should add shifts that do not overlap with existing ones', async () => {
			mockedVolunteersService.getShiftsByDayAndTask.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([]);
			mockedVolunteersService.addShift.mockResolvedValue(true as any);

			const response = await request(app)
				.post('/api/volunteers/add/shift')
				.send({
					Day: 'Saturday',
					TaskName: 'BBQ',
					Shifts: { '08:00 - 10:00': { MaxVolunteers: 3, Timespan: '08:00 - 10:00' } },
				});

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Shifts added successfully for task BBQ on day Saturday' });
			expect(mockedVolunteersService.addShift).toHaveBeenCalledTimes(1);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should merge new shifts with existing shifts for the same task before checking overlap', async () => {
			const existingShift: Shift = { MaxVolunteers: 2, Timespan: '08:00 - 10:00', Volunteers: {} };
			mockedVolunteersService.getShiftsByDayAndTask.mockResolvedValue({ existing: existingShift });
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([]);
			mockedVolunteersService.addShift.mockResolvedValue(true as any);

			await request(app)
				.post('/api/volunteers/add/shift')
				.send({
					Day: 'Saturday',
					TaskName: 'BBQ',
					Shifts: { '12:00 - 14:00': { MaxVolunteers: 3, Timespan: '12:00 - 14:00' } },
				});

			// getOverlappingShifts should be called with BOTH the existing shift and the new one merged together
			expect(mockedVolunteersService.getOverlappingShifts).toHaveBeenCalledWith(
				expect.objectContaining({
					'08:00 - 10:00': existingShift,
					'12:00 - 14:00': { MaxVolunteers: 3, Timespan: '12:00 - 14:00' },
				}),
			);
		});

		it('should return 400 and list the conflicting timespans when shifts overlap', async () => {
			mockedVolunteersService.getShiftsByDayAndTask.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([
				{ MaxVolunteers: 3, Timespan: '08:00 - 10:00', Volunteers: {} },
				{ MaxVolunteers: 3, Timespan: '09:00 - 11:00', Volunteers: {} },
			]);

			const response = await request(app)
				.post('/api/volunteers/add/shift')
				.send({
					Day: 'Saturday',
					TaskName: 'BBQ',
					Shifts: {
						a: { MaxVolunteers: 3, Timespan: '08:00 - 10:00' },
						b: { MaxVolunteers: 3, Timespan: '09:00 - 11:00' },
					},
				});

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'The following shifts overlap: 08:00 - 10:00, 09:00 - 11:00',
			});
			expect(mockedVolunteersService.addShift).not.toHaveBeenCalled();
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/volunteers/add/shift').send({ Day: 'Saturday' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedVolunteersService.getShiftsByDayAndTask).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedVolunteersService.getShiftsByDayAndTask.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app)
				.post('/api/volunteers/add/shift')
				.send({
					Day: 'Saturday',
					TaskName: 'BBQ',
					Shifts: { a: { MaxVolunteers: 3, Timespan: '08:00 - 10:00' } },
				});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/volunteers/add/volunteer', () => {
		const basePayload = {
			Shifts: [{ Day: 'Saturday', TaskName: 'BBQ', Shift: '08:00 - 10:00' }],
			Volunteer: volunteer,
		};

		it('should add a volunteer to a shift and send a confirmation email', async () => {
			mockedVolunteersService.getShiftsOfVolunteer.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([]);
			mockedVolunteersService.getShiftsByDayAndTask.mockResolvedValue({
				existing: { MaxVolunteers: 3, Timespan: '08:00 - 10:00', Volunteers: {} },
			});
			mockedVolunteersService.addVolunteer.mockResolvedValue(true as any);
			mockedVolunteersService.formatShiftsOfVolunteer.mockReturnValue([]);

			const response = await request(app).post('/api/volunteers/add/volunteer').send(basePayload);

			expect(response.status).toBe(201);
			expect(response.body).toEqual({ message: 'Volunteer Jane Doe added successfully' });
			expect(mockedVolunteersService.addVolunteer).toHaveBeenCalledWith('/Saturday/Tasks/BBQ/08:00 - 10:00/Volunteers/Jane Doe', volunteer);
			expect(mockedSendVolunteerEmail).toHaveBeenCalledTimes(1);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should return 400 when the requested shifts overlap with the volunteer’s existing shifts', async () => {
			mockedVolunteersService.getShiftsOfVolunteer.mockResolvedValue({
				existing: { MaxVolunteers: 3, Timespan: '09:00 - 11:00', Volunteers: {} },
			});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([{ MaxVolunteers: 3, Timespan: '08:00 - 10:00', Volunteers: {} }]);

			const response = await request(app).post('/api/volunteers/add/volunteer').send(basePayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'The following shifts overlap with existing shifts for the volunteer: 08:00 - 10:00',
			});
			expect(mockedVolunteersService.addVolunteer).not.toHaveBeenCalled();
		});

		it('should return 400 when the shift is already full', async () => {
			mockedVolunteersService.getShiftsOfVolunteer.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([]);
			mockedVolunteersService.getShiftsByDayAndTask.mockResolvedValue({
				existing: {
					MaxVolunteers: 1,
					Timespan: '08:00 - 10:00',
					Volunteers: { 'Existing Person': secondVolunteer },
				},
			});

			const response = await request(app).post('/api/volunteers/add/volunteer').send(basePayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'The shift 08:00 - 10:00 for task BBQ on day Saturday is already full',
			});
			expect(mockedVolunteersService.addVolunteer).not.toHaveBeenCalled();
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/volunteers/add/volunteer').send({ Shifts: [] });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedVolunteersService.getShiftsOfVolunteer).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedVolunteersService.getShiftsOfVolunteer.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/volunteers/add/volunteer').send(basePayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/volunteers/transfer/volunteer', () => {
		const transferPayload = {
			FirstVolunteer: { Day: 'Saturday', TaskName: 'BBQ', Shift: '08:00 - 10:00', Volunteer: volunteer },
			SecondVolunteer: { Day: 'Saturday', TaskName: 'BBQ', Shift: '10:00 - 12:00', Volunteer: secondVolunteer },
		};

		it('should transfer two volunteers and email both of them', async () => {
			// Call order in the controller:
			// 1. firstVolunteer exists in firstVolunteer's shift        -> true
			// 2. firstVolunteer already exists in secondVolunteer's shift -> false
			// 3. secondVolunteer exists in secondVolunteer's shift      -> true
			// 4. secondVolunteer already exists in firstVolunteer's shift -> false
			mockedVolunteersService.checkVolunteerExists.mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
			mockedVolunteersService.getShiftsOfVolunteer.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([]);
			mockedVolunteersService.removeVolunteer.mockResolvedValue(true as any);
			mockedVolunteersService.addVolunteer.mockResolvedValue(true as any);
			mockedVolunteersService.getFormattedShiftsOfVolunteer.mockResolvedValue([]);

			const response = await request(app).post('/api/volunteers/transfer/volunteer').send(transferPayload);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Volunteers transferred successfully' });
			expect(mockedVolunteersService.removeVolunteer).toHaveBeenCalledTimes(2);
			expect(mockedVolunteersService.addVolunteer).toHaveBeenCalledTimes(2);
			expect(mockedSendTransferEmail).toHaveBeenCalledTimes(2);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should support transferring into a blank (empty) shift', async () => {
			const blankPayload = {
				FirstVolunteer: { Day: 'Saturday', TaskName: 'BBQ', Shift: '08:00 - 10:00', Volunteer: volunteer },
				SecondVolunteer: { Day: 'Saturday', TaskName: 'BBQ', Shift: '10:00 - 12:00', Volunteer: { Blank: true } },
			};
			mockedVolunteersService.checkVolunteerExists.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
			mockedVolunteersService.getShiftsOfVolunteer.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValue([]);
			mockedVolunteersService.removeVolunteer.mockResolvedValue(true as any);
			mockedVolunteersService.addVolunteer.mockResolvedValue(true as any);
			mockedVolunteersService.getFormattedShiftsOfVolunteer.mockResolvedValue([]);

			const response = await request(app).post('/api/volunteers/transfer/volunteer').send(blankPayload);

			expect(response.status).toBe(200);
			// Only the first (real) volunteer should be removed/re-added/emailed; the blank slot is a no-op
			expect(mockedVolunteersService.removeVolunteer).toHaveBeenCalledTimes(1);
			expect(mockedVolunteersService.addVolunteer).toHaveBeenCalledTimes(1);
			expect(mockedSendTransferEmail).toHaveBeenCalledTimes(1);
		});

		// NOTE: the controller's "same volunteer" guard is `firstVolunteer.Volunteer === secondVolunteer.Volunteer`,
		// a reference-equality check. Over real HTTP, the body is JSON-serialized and re-parsed, so the two
		// Volunteer objects are always different object instances even when they represent the same person —
		// meaning this guard can never actually fire in production. This test documents that current (buggy)
		// behavior: sending the same person twice does NOT get caught by this check and instead falls through
		// to the "does not exist in shift" check, since no existence mock was set up.
		it('does not catch a transfer of the same volunteer to themselves (reference-equality bug)', async () => {
			const samePayload = {
				FirstVolunteer: { Day: 'Saturday', TaskName: 'BBQ', Shift: '08:00 - 10:00', Volunteer: volunteer },
				SecondVolunteer: { Day: 'Saturday', TaskName: 'BBQ', Shift: '10:00 - 12:00', Volunteer: volunteer },
			};

			const response = await request(app).post('/api/volunteers/transfer/volunteer').send(samePayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'The first volunteer does not exist in the specified shift',
			});
			expect(mockedVolunteersService.checkVolunteerExists).toHaveBeenCalled();
		});

		it('should return 400 when the first volunteer does not actually exist in the specified shift', async () => {
			mockedVolunteersService.checkVolunteerExists.mockResolvedValue(false);

			const response = await request(app).post('/api/volunteers/transfer/volunteer').send(transferPayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'The first volunteer does not exist in the specified shift',
			});
			expect(mockedVolunteersService.removeVolunteer).not.toHaveBeenCalled();
		});

		it('should return 400 when the new shifts would overlap with existing shifts', async () => {
			// Both volunteers pass existence checks; the overlap check is what should reject the request.
			mockedVolunteersService.checkVolunteerExists
				.mockResolvedValueOnce(true) // first volunteer exists in own shift
				.mockResolvedValueOnce(false) // first volunteer not already in second shift
				.mockResolvedValueOnce(true) // second volunteer exists in own shift
				.mockResolvedValueOnce(false); // second volunteer not already in first shift
			mockedVolunteersService.getShiftsOfVolunteer.mockResolvedValue({});
			mockedVolunteersService.getOverlappingShifts.mockResolvedValueOnce([{ MaxVolunteers: 3, Timespan: '10:00 - 12:00', Volunteers: {} }]);

			const response = await request(app).post('/api/volunteers/transfer/volunteer').send(transferPayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'The new shifts would overlap with existing shifts for the volunteers',
			});
			expect(mockedVolunteersService.removeVolunteer).not.toHaveBeenCalled();
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/volunteers/transfer/volunteer').send({ FirstVolunteer: {} });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
		});

		it('should return 500 when service throws', async () => {
			mockedVolunteersService.checkVolunteerExists.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/volunteers/transfer/volunteer').send(transferPayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
