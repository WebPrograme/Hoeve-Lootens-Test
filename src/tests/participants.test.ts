// src/tests/participants.test.ts

import request from 'supertest';
import app, { server } from '../index.js';
import participantsService from '../services/participants.service.js';
import eventsService from '../services/events.service.js';
import createQRCode from '../helpers/qrcode.helper.js';
import { sendParticipantEmail } from '../emails/participants.email.js';
import { PayMethods } from '../types/participant.type.js';
import { EventTypes } from '../types/events.type.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/participants.service.js');
jest.mock('../services/events.service.js');
jest.mock('../helpers/qrcode.helper.js');
jest.mock('../emails/participants.email.js', () => ({
	sendParticipantEmail: jest.fn().mockResolvedValue(undefined),
	sendPaymentReminderEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));

const mockedParticipantsService = participantsService as jest.Mocked<typeof participantsService>;
const mockedEventsService = eventsService as jest.Mocked<typeof eventsService>;
const mockedCreateQRCode = createQRCode as jest.MockedFunction<typeof createQRCode>;
const mockedSendParticipantEmail = sendParticipantEmail as jest.MockedFunction<typeof sendParticipantEmail>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };

// A payload that satisfies `participantSchema` used by POST /add
const validParticipantPayload = {
	FirstName: 'Jane',
	LastName: 'Doe',
	Email: 'jane@example.com',
	Phone: '0470000000',
	Address: 'Main street 1',
	UserCode: 'AB1234',
	Event: 'Summer Party',
	Amount: 25,
	Quantity: 1,
	CreatedAt: '2026-07-01T00:00:00.000Z',
	PayMethod: PayMethods.Payconiq,
	PayDate: '2026-07-01T00:00:00.000Z',
};

const validEvent = {
	Name: 'Summer Party',
	ID: 'event-1',
	Type: EventTypes.QR,
	Date: '2026-08-01',
	MaxPlaces: 100,
	AvailablePlaces: 50,
	Price: 10,
};

describe('Participants API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/participants', () => {
		it('should return all participants', async () => {
			const participants = [validParticipantPayload];
			mockedParticipantsService.getParticipants.mockResolvedValue(participants as any);

			const response = await request(app).get('/api/participants');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(participants);
			expect(mockedParticipantsService.getParticipants).toHaveBeenCalledTimes(1);
		});

		it('should return 404 when no participants exist', async () => {
			mockedParticipantsService.getParticipants.mockResolvedValue(null as any);

			const response = await request(app).get('/api/participants');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'No participants found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipants.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/participants');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('GET /api/participants/email/:Event/:Email', () => {
		it('should return a participant by email', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([validParticipantPayload] as any);

			const response = await request(app).get('/api/participants/email/Summer%20Party/jane@example.com');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(validParticipantPayload);
			expect(mockedParticipantsService.getParticipantsByEvent).toHaveBeenCalledWith('Summer Party');
		});

		it('should return 404 when no participant matches the email', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([] as any);

			const response = await request(app).get('/api/participants/email/Summer%20Party/unknown@example.com');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Participant with Email unknown@example.com not found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/participants/email/Summer%20Party/jane@example.com');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('GET /api/participants/usercode/:Event/:UserCode', () => {
		it('should return a participant by user code', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([validParticipantPayload] as any);

			const response = await request(app).get('/api/participants/usercode/Summer%20Party/AB1234');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(validParticipantPayload);
			expect(mockedParticipantsService.getParticipantsByEvent).toHaveBeenCalledWith('Summer Party');
		});

		it('should return 404 when no participant matches the user code', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([] as any);

			const response = await request(app).get('/api/participants/usercode/Summer%20Party/ZZ0000');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Participant with UserCode ZZ0000 not found',
			});
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/participants/usercode/Summer%20Party/AB1234');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/participants/add', () => {
		it('should add a participant, deduct places, and send a confirmation email', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([] as any);
			mockedEventsService.getEvent.mockResolvedValue(validEvent as any);
			mockedCreateQRCode.mockResolvedValue('https://example.com/qr.png');
			mockedParticipantsService.addParticipant.mockResolvedValue({
				...validParticipantPayload,
				QR: 'https://example.com/qr.png',
			} as any);
			mockedEventsService.updateAvailablePlaces.mockResolvedValue(49 as any);

			const response = await request(app).post('/api/participants/add').send(validParticipantPayload);

			expect(response.status).toBe(201);
			expect(response.body).toEqual({
				message: `Participant added successfully with UserCode: ${validParticipantPayload.UserCode}`,
				participant: { ...validParticipantPayload, QR: 'https://example.com/qr.png' },
			});
			expect(mockedCreateQRCode).toHaveBeenCalledWith(validParticipantPayload.UserCode, validParticipantPayload.Event, validEvent.ID);
			expect(mockedEventsService.updateAvailablePlaces).toHaveBeenCalledWith(validParticipantPayload.Event, -validParticipantPayload.Quantity);
			expect(mockedSendParticipantEmail).toHaveBeenCalledTimes(1);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should not generate a QR code or send an email for Cash payments', async () => {
			const cashPayload = { ...validParticipantPayload, PayMethod: PayMethods.Cash };
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([] as any);
			mockedEventsService.getEvent.mockResolvedValue(validEvent as any);
			mockedParticipantsService.addParticipant.mockResolvedValue(cashPayload as any);
			mockedEventsService.updateAvailablePlaces.mockResolvedValue(49 as any);

			const response = await request(app).post('/api/participants/add').send(cashPayload);

			expect(response.status).toBe(201);
			expect(mockedCreateQRCode).not.toHaveBeenCalled();
			expect(mockedSendParticipantEmail).not.toHaveBeenCalled();
		});

		it('should return 400 when the payload fails validation', async () => {
			const invalidPayload = { FirstName: 'Jane' };

			const response = await request(app).post('/api/participants/add').send(invalidPayload);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedParticipantsService.getParticipantsByEvent).not.toHaveBeenCalled();
		});

		it('should return 400 when the participant is already registered', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([{ ...validParticipantPayload }] as any);

			const response = await request(app).post('/api/participants/add').send(validParticipantPayload);

			expect(response.status).toBe(409);
			expect(response.body).toEqual({
				success: false,
				message: `Participant with email ${validParticipantPayload.Email} is already registered for event ${validParticipantPayload.Event}`,
			});
			expect(mockedEventsService.getEvent).not.toHaveBeenCalled();
		});

		it('should return 404 when the event does not exist', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([] as any);
			mockedEventsService.getEvent.mockResolvedValue(null as any);

			const response = await request(app).post('/api/participants/add').send(validParticipantPayload);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: `Event with name ${validParticipantPayload.Event} not found`,
			});
		});

		it('should return 403 when there are not enough available places', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([] as any);
			mockedEventsService.getEvent.mockResolvedValue({ ...validEvent, AvailablePlaces: 0 } as any);

			const response = await request(app).post('/api/participants/add').send(validParticipantPayload);

			expect(response.status).toBe(403);
			expect(response.body).toEqual({
				success: false,
				message: `Not enough available places for event ${validParticipantPayload.Event}`,
			});
			expect(mockedParticipantsService.addParticipant).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/participants/add').send(validParticipantPayload);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/participants/add/free', () => {
		it('should add free participants and deduct total quantity from available places', async () => {
			mockedParticipantsService.getLatestFreeParticipantByEvent.mockResolvedValue(null as any);
			mockedEventsService.getEvent.mockResolvedValue(validEvent as any);
			mockedCreateQRCode.mockResolvedValue('https://example.com/qr.png');
			mockedParticipantsService.addParticipant.mockResolvedValue({} as any);
			mockedEventsService.updateAvailablePlaces.mockResolvedValue(46 as any);

			const response = await request(app).post('/api/participants/add/free').send({
				Event: 'Summer Party',
				Amount: 2,
				Worth: 2,
			});

			expect(response.status).toBe(201);
			expect(response.body).toEqual({
				GG0001: 'https://example.com/qr.png',
				GG0002: 'https://example.com/qr.png',
			});
			expect(mockedParticipantsService.addParticipant).toHaveBeenCalledTimes(2);
			expect(mockedEventsService.updateAvailablePlaces).toHaveBeenCalledWith('Summer Party', -4);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should continue UserCode numbering from the latest free participant', async () => {
			mockedParticipantsService.getLatestFreeParticipantByEvent.mockResolvedValue({
				UserCode: 'GG0007',
			} as any);
			mockedEventsService.getEvent.mockResolvedValue(validEvent as any);
			mockedCreateQRCode.mockResolvedValue('https://example.com/qr.png');
			mockedParticipantsService.addParticipant.mockResolvedValue({} as any);
			mockedEventsService.updateAvailablePlaces.mockResolvedValue(48 as any);

			await request(app).post('/api/participants/add/free').send({
				Event: 'Summer Party',
				Amount: 1,
				Worth: 1,
			});

			expect(mockedParticipantsService.addParticipant).toHaveBeenCalledWith(expect.objectContaining({ UserCode: 'GG0008' }));
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/participants/add/free').send({ Event: 'Summer Party' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
		});

		it('should return 404 when the event does not exist', async () => {
			mockedParticipantsService.getLatestFreeParticipantByEvent.mockResolvedValue(null as any);
			mockedEventsService.getEvent.mockResolvedValue(null as any);

			const response = await request(app).post('/api/participants/add/free').send({
				Event: 'Unknown',
				Amount: 1,
				Worth: 1,
			});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Event with name Unknown not found',
			});
		});

		it('should return 403 when there are not enough available places', async () => {
			mockedParticipantsService.getLatestFreeParticipantByEvent.mockResolvedValue(null as any);
			mockedEventsService.getEvent.mockResolvedValue({ ...validEvent, AvailablePlaces: 1 } as any);

			const response = await request(app).post('/api/participants/add/free').send({
				Event: 'Summer Party',
				Amount: 2,
				Worth: 2,
			});

			expect(response.status).toBe(403);
			expect(response.body).toEqual({
				success: false,
				message: 'Not enough available places for event Summer Party',
			});
			expect(mockedParticipantsService.addParticipant).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getLatestFreeParticipantByEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/participants/add/free').send({
				Event: 'Summer Party',
				Amount: 1,
				Worth: 1,
			});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('DELETE /api/participants/remove', () => {
		it('should remove a participant', async () => {
			mockedParticipantsService.getParticipantByUserCode.mockResolvedValue(validParticipantPayload as any);
			mockedParticipantsService.removeParticipant.mockResolvedValue(undefined as any);

			const response = await request(app).delete('/api/participants/remove').send({
				UserCode: 'AB1234',
				Event: 'Summer Party',
			});

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Participant with UserCode AB1234 removed from event Summer Party',
			});
			expect(mockedParticipantsService.removeParticipant).toHaveBeenCalledWith('Summer Party', 'AB1234');
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).delete('/api/participants/remove').send({ UserCode: 'AB1234' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedParticipantsService.getParticipantByUserCode).not.toHaveBeenCalled();
		});

		it('should return 404 when the participant does not exist', async () => {
			mockedParticipantsService.getParticipantByUserCode.mockResolvedValue(null as any);

			const response = await request(app).delete('/api/participants/remove').send({
				UserCode: 'ZZ0000',
				Event: 'Summer Party',
			});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Participant with UserCode ZZ0000 not found for event Summer Party',
			});
			expect(mockedParticipantsService.removeParticipant).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipantByUserCode.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).delete('/api/participants/remove').send({
				UserCode: 'AB1234',
				Event: 'Summer Party',
			});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/participants/payment', () => {
		it('should add a payment to a participant', async () => {
			mockedParticipantsService.getParticipantByUserCode.mockResolvedValue(validParticipantPayload as any);
			mockedParticipantsService.addPayment.mockResolvedValue(undefined as any);

			const response = await request(app).post('/api/participants/payment').send({
				UserCode: 'AB1234',
				EventName: 'Summer Party',
				PayMethod: PayMethods.Cash,
				PayDate: '2026-07-01T00:00:00.000Z',
			});

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Payment added for participant with UserCode AB1234 in event Summer Party',
			});
			expect(mockedParticipantsService.addPayment).toHaveBeenCalledWith('Summer Party', 'AB1234', '2026-07-01T00:00:00.000Z', PayMethods.Cash);
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should return 400 when the payload fails validation', async () => {
			const response = await request(app).post('/api/participants/payment').send({
				UserCode: 'AB1234',
			});

			expect(response.status).toBe(400);
			expect(response.body).toEqual({
				success: false,
				message: 'Validation failed',
			});
			expect(mockedParticipantsService.getParticipantByUserCode).not.toHaveBeenCalled();
		});

		it('should return 404 when the participant does not exist', async () => {
			mockedParticipantsService.getParticipantByUserCode.mockResolvedValue(null as any);

			const response = await request(app).post('/api/participants/payment').send({
				UserCode: 'ZZ0000',
				EventName: 'Summer Party',
				PayMethod: PayMethods.Cash,
				PayDate: '2026-07-01T00:00:00.000Z',
			});

			expect(response.status).toBe(404);
			expect(response.body).toEqual({
				success: false,
				message: 'Participant with UserCode ZZ0000 not found for event Summer Party',
			});
			expect(mockedParticipantsService.addPayment).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipantByUserCode.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/participants/payment').send({
				UserCode: 'AB1234',
				EventName: 'Summer Party',
				PayMethod: PayMethods.Cash,
				PayDate: '2026-07-01T00:00:00.000Z',
			});

			expect(response.status).toBe(500);
			expect(response.body).toEqual({
				success: false,
				message: 'Internal server error',
			});
		});
	});

	describe('POST /api/participants/payment-reminders', () => {
		it('should send reminders only to unpaid participants', async () => {
			const paid = { ...validParticipantPayload, UserCode: 'AA1111', PayMethod: PayMethods.Cash };
			const unpaid = { ...validParticipantPayload, UserCode: 'BB2222', PayMethod: PayMethods.NietBetaald };
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([paid, unpaid] as any);
			mockedParticipantsService.sendPaymentReminders.mockResolvedValue(undefined as any);

			const response = await request(app).post('/api/participants/payment-reminders').send({
				EventName: 'Summer Party',
			});

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				message: 'Payment reminders sent to unpaid participants for event Summer Party',
			});
			expect(mockedParticipantsService.sendPaymentReminders).toHaveBeenCalledWith([unpaid], 'Summer Party');
			expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
		});

		it('should still succeed with an empty list when nobody is unpaid', async () => {
			const paid = { ...validParticipantPayload, PayMethod: PayMethods.Payconiq };
			mockedParticipantsService.getParticipantsByEvent.mockResolvedValue([paid] as any);
			mockedParticipantsService.sendPaymentReminders.mockResolvedValue(undefined as any);

			const response = await request(app).post('/api/participants/payment-reminders').send({
				EventName: 'Summer Party',
			});

			expect(response.status).toBe(200);
			expect(mockedParticipantsService.sendPaymentReminders).toHaveBeenCalledWith([], 'Summer Party');
		});

		it('should return 500 when service throws', async () => {
			mockedParticipantsService.getParticipantsByEvent.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/participants/payment-reminders').send({
				EventName: 'Summer Party',
			});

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
