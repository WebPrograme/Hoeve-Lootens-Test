// src/tests/bancontact.test.ts
//
// The Bancontact API itself is faked by mocking global.fetch. Each test queues the responses
// Bancontact would give, in order (e.g. GET /payments/{id} for a callback).

import request from 'supertest';
import app, { server } from '../index.js';
import participantsService from '../services/participants.service.js';
import eventsService from '../services/events.service.js';
import ordersService from '../services/table-ordering/orders.service.js';
import menuService from '../services/table-ordering/menu.service.js';
import createQRCode from '../helpers/qrcode.helper.js';
import { sendParticipantEmail } from '../emails/participants.email.js';
import connectionManager from '../websocket/connectionManager.js';
import orderEvents from '../websocket/orderEvents.js';

jest.mock('../services/participants.service.js');
jest.mock('../services/events.service.js');
jest.mock('../services/table-ordering/menu.service.js');
// Keep the real calculateOrderTotal (it uses the mocked menu service), mock the database calls
jest.mock('../services/table-ordering/orders.service.js', () => {
	const actual = jest.requireActual('../services/table-ordering/orders.service.js');
	const mocked = {
		getAllOrders: jest.fn(),
		getPaidOrders: jest.fn(),
		getOrderById: jest.fn(),
		addOrder: jest.fn(),
		deleteOrder: jest.fn(),
		updateOrder: jest.fn(),
		calculateOrderTotal: actual.calculateOrderTotal,
	};
	return { __esModule: true, ...mocked, default: mocked };
});
jest.mock('../helpers/qrcode.helper.js');
jest.mock('../emails/participants.email.js', () => ({
	sendParticipantEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../websocket/connectionManager.js', () => ({
	sendToConnection: jest.fn(),
}));
jest.mock('../websocket/orderEvents.js', () => ({
	__esModule: true,
	default: { emitOrderCreated: jest.fn(), emitOrderUpdated: jest.fn(), emitOrderDeleted: jest.fn(), emitOrderPaid: jest.fn() },
}));
jest.mock('../middleware/auth.js', () => {
	const { UnauthorizedError } = jest.requireActual('../errors.js');
	return {
		isAuthenticated: (req: any, res: any, next: any) =>
			req.headers.authorization === 'Bearer valid-token' ? next() : next(new UnauthorizedError('No token provided')),
		checkEmail: () => true,
	};
});

const mockedParticipants = participantsService as jest.Mocked<typeof participantsService>;
const mockedEvents = eventsService as jest.Mocked<typeof eventsService>;
const mockedOrders = ordersService as jest.Mocked<typeof ordersService>;
const mockedMenu = menuService as jest.Mocked<typeof menuService>;
const mockedCreateQRCode = createQRCode as jest.MockedFunction<typeof createQRCode>;
const mockedSendParticipantEmail = sendParticipantEmail as jest.MockedFunction<typeof sendParticipantEmail>;
const mockedConnectionManager = connectionManager as jest.Mocked<typeof connectionManager>;
const mockedOrderEvents = orderEvents as jest.Mocked<typeof orderEvents>;

const API = 'https://merchant.api.bancontact.net/v3';
const AUTH = { Authorization: 'Bearer valid-token' };

// Queue fake Bancontact responses, in the order the code will call fetch
const bancontactResponds = (...responses: { body: any; status?: number }[]) => {
	const fetchMock = jest.fn();
	for (const { body, status = 200 } of responses) {
		fetchMock.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: jest.fn().mockResolvedValue(body) });
	}
	global.fetch = fetchMock as any;
	return fetchMock;
};

const qrResponse = {
	body: {
		_links: {
			qrcode: { href: 'https://bancontact.example.com/qr/abc' },
			deeplink: { href: 'https://bancontact.example.com/deeplink/abc' },
		},
	},
};

const sentBody = (fetchMock: jest.Mock, call = 0) => JSON.parse(fetchMock.mock.calls[call][1].body);

describe('Bancontact API', () => {
	const originalCallbackBase = process.env.PAYCONIQ_CALLBACK_BASE_URL;

	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
		jest.spyOn(console, 'warn').mockImplementation(() => {});
		process.env.PAYCONIQ_CALLBACK_BASE_URL = 'https://api.example.com';
	});

	afterEach(() => {
		jest.restoreAllMocks();
		process.env.PAYCONIQ_CALLBACK_BASE_URL = originalCallbackBase;
	});

	// ─────────────────────────────── create-qr ───────────────────────────────

	describe('POST /api/bancontact/create-qr/:purpose', () => {
		it('returns 400 for an unknown purpose', async () => {
			const fetchMock = bancontactResponds();

			const response = await request(app).post('/api/bancontact/create-qr/donations').send({ Amount: 5 });

			expect(response.status).toBe(400);
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it('returns 502 with a clear message when Bancontact rejects the request', async () => {
			bancontactResponds({ body: { message: 'Invalid token' }, status: 401 });

			const response = await request(app).post('/api/bancontact/create-qr/events').send({ Amount: 25, UserCode: 'AB1234', Event: 'Summer Party' });

			expect(response.status).toBe(502);
			expect(response.body).toEqual({ success: false, message: 'Bancontact API error (401): Invalid token' });
		});

		it('returns 502 when Bancontact answers without a QR code', async () => {
			bancontactResponds({ body: {} });

			const response = await request(app).post('/api/bancontact/create-qr/events').send({ Amount: 25, UserCode: 'AB1234', Event: 'Summer Party' });

			expect(response.status).toBe(502);
			expect(response.body).toEqual({ success: false, message: 'Bancontact API did not return a QR code' });
		});

		it('returns 500 when Bancontact cannot be reached', async () => {
			global.fetch = jest.fn().mockRejectedValue(new Error('network down')) as any;

			const response = await request(app).post('/api/bancontact/create-qr/events').send({ Amount: 25, UserCode: 'AB1234', Event: 'Summer Party' });

			expect(response.status).toBe(500);
		});
	});

	describe('POST /api/bancontact/create-qr/events', () => {
		const validPayload = { Amount: 25, UserCode: 'AB1234', Event: 'Summer Party' };

		it('creates a payment with the events callback URL and returns the QR/deeplink', async () => {
			const fetchMock = bancontactResponds(qrResponse);

			const response = await request(app).post('/api/bancontact/create-qr/events').send(validPayload);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				status: 200,
				result: { qr: 'https://bancontact.example.com/qr/abc', deeplink: 'https://bancontact.example.com/deeplink/abc' },
			});

			const [url, options] = fetchMock.mock.calls[0];
			expect(url).toBe(`${API}/payments`);
			expect(options.method).toBe('POST');
			expect(options.headers.Authorization).toMatch(/^Bearer /);
			expect(sentBody(fetchMock)).toEqual({
				amount: 2500,
				currency: 'EUR',
				reference: 'AB1234',
				description: 'AB1234-Summer Party',
				returnUrl: 'https://www.hoevelootens.be/success/?usercode=AB1234&event=Summer%20Party&type=event',
				callbackUrl: 'https://api.example.com/api/bancontact/callback/events',
			});
		});

		it('converts euros to whole cents without floating point errors', async () => {
			const fetchMock = bancontactResponds(qrResponse);

			await request(app)
				.post('/api/bancontact/create-qr/events')
				.send({ ...validPayload, Amount: 19.99 });

			expect(sentBody(fetchMock).amount).toBe(1999);
		});

		it.each([
			['missing UserCode', { Amount: 25, Event: 'Summer Party' }],
			['negative Amount', { ...validPayload, Amount: -5 }],
			['empty Event', { ...validPayload, Event: '' }],
		])('returns 400 for %s', async (_label, body) => {
			const fetchMock = bancontactResponds(qrResponse);

			const response = await request(app).post('/api/bancontact/create-qr/events').send(body);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(fetchMock).not.toHaveBeenCalled();
		});
	});

	describe('POST /api/bancontact/create-qr/table-ordering', () => {
		const menuItems: any[] = [
			{ ID: 'beer-1', Name: 'Beer', Price: 3.5, Available: true, Category: 'Drinks' },
			{ ID: 'fries-1', Name: 'Fries', Price: 4, Available: true, Category: 'Food' },
		];
		const order: any = {
			ID: 'order-1',
			TableNumber: 7,
			Items: [
				{ MenuItemID: 'beer-1', Quantity: 2 },
				{ MenuItemID: 'fries-1', Quantity: 1 },
			],
			Status: 'Pending',
		};

		it('calculates the amount from the menu, ignoring any Amount the client sends', async () => {
			mockedOrders.getOrderById.mockResolvedValue(order);
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);
			const fetchMock = bancontactResponds(qrResponse);

			const response = await request(app).post('/api/bancontact/create-qr/table-ordering').send({ OrderID: 'order-1', Amount: 0.01 });

			expect(response.status).toBe(200);
			expect(sentBody(fetchMock)).toEqual({
				amount: 1100, // 2 × 3.50 + 1 × 4.00
				currency: 'EUR',
				reference: 'order-1',
				description: 'Tafel 7 - order-1',
				returnUrl: 'https://www.hoevelootens.be/success/?orderid=order-1&type=table-ordering',
				callbackUrl: 'https://api.example.com/api/bancontact/callback/table-ordering',
			});
		});

		it('returns 404 for an unknown order', async () => {
			mockedOrders.getOrderById.mockResolvedValue(null);
			const fetchMock = bancontactResponds(qrResponse);

			const response = await request(app).post('/api/bancontact/create-qr/table-ordering').send({ OrderID: 'order-9' });

			expect(response.status).toBe(404);
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it('returns 409 for an order that is already paid', async () => {
			mockedOrders.getOrderById.mockResolvedValue({ ...order, Status: 'Paid' });
			const fetchMock = bancontactResponds(qrResponse);

			const response = await request(app).post('/api/bancontact/create-qr/table-ordering').send({ OrderID: 'order-1' });

			expect(response.status).toBe(409);
			expect(response.body).toEqual({ success: false, message: 'Order with ID order-1 is already Paid' });
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it('returns 400 when an item is no longer on the menu', async () => {
			mockedOrders.getOrderById.mockResolvedValue(order);
			mockedMenu.getFlattenedMenuItems.mockResolvedValue([menuItems[0]]);
			bancontactResponds(qrResponse);

			const response = await request(app).post('/api/bancontact/create-qr/table-ordering').send({ OrderID: 'order-1' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Menu item with ID fries-1 not found' });
		});

		it('returns 400 for a malformed OrderID', async () => {
			const response = await request(app).post('/api/bancontact/create-qr/table-ordering').send({ OrderID: 'nope' });

			expect(response.status).toBe(400);
			expect(mockedOrders.getOrderById).not.toHaveBeenCalled();
		});
	});

	// ─────────────────────────────── callbacks ───────────────────────────────

	describe('POST /api/bancontact/callback/:purpose', () => {
		it('returns 400 without a paymentId and does not call Bancontact', async () => {
			const fetchMock = bancontactResponds();

			const response = await request(app).post('/api/bancontact/callback/events').send({ status: 'SUCCEEDED', reference: 'AB1234' });

			expect(response.status).toBe(400);
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it('looks the payment up at Bancontact instead of trusting the callback body', async () => {
			const fetchMock = bancontactResponds({ body: { paymentId: 'pay-1', status: 'EXPIRED', amount: 2500, reference: 'AB1234' } });

			// A forged callback claiming SUCCEEDED
			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1', status: 'SUCCEEDED', reference: 'AB1234' });

			expect(fetchMock.mock.calls[0][0]).toBe(`${API}/payments/pay-1`);
			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Payment status EXPIRED ignored' });
			expect(mockedParticipants.addPayment).not.toHaveBeenCalled();
			expect(mockedConnectionManager.sendToConnection).not.toHaveBeenCalled();
		});

		it.each(['PENDING', 'CANCELLED', 'FAILED', 'AUTHORIZATION_FAILED'])('answers 200 (so Bancontact stops retrying) for status %s', async (status) => {
			bancontactResponds({ body: { paymentId: 'pay-1', status, amount: 2500, reference: 'AB1234' } });

			const response = await request(app).post('/api/bancontact/callback/table-ordering').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(200);
			expect(mockedOrders.updateOrder).not.toHaveBeenCalled();
		});

		it('returns 502 when Bancontact does not know the payment', async () => {
			bancontactResponds({ body: { message: 'Payment not found' }, status: 404 });

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'fake' });

			expect(response.status).toBe(502);
			expect(mockedParticipants.addPayment).not.toHaveBeenCalled();
		});
	});

	describe('POST /api/bancontact/callback/events', () => {
		const participant: any = { FirstName: 'Jane', LastName: 'Doe', Email: 'jane@example.com', UserCode: 'AB1234', Event: 'Summer Party' };
		const qrEvent: any = { ID: 'event-1', Name: 'Summer Party', Type: 'QR' };
		const succeeded = (description = 'AB1234-Summer Party') => ({
			body: { paymentId: 'pay-1', status: 'SUCCEEDED', amount: 2500, reference: 'AB1234', description },
		});

		it('records the payment, creates the QR (QR event), emails and notifies the payer', async () => {
			bancontactResponds(succeeded());
			mockedParticipants.getParticipantByUserCode.mockResolvedValue({ ...participant });
			mockedEvents.getEvent.mockResolvedValue(qrEvent);
			mockedCreateQRCode.mockResolvedValue('https://example.com/qr.png');

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Payment successful' });
			expect(mockedParticipants.getParticipantByUserCode).toHaveBeenCalledWith('Summer Party', 'AB1234');
			expect(mockedParticipants.addPayment).toHaveBeenCalledWith('Summer Party', 'AB1234', expect.any(String), 'Payconiq');
			expect(mockedCreateQRCode).toHaveBeenCalledWith('AB1234', 'Summer Party', 'event-1');
			expect(mockedParticipants.addQrCode).toHaveBeenCalledWith('Summer Party', 'AB1234', 'https://example.com/qr.png');
			expect(mockedSendParticipantEmail).toHaveBeenCalledWith(expect.objectContaining({ UserCode: 'AB1234', Type: 'QR', QR: 'https://example.com/qr.png' }));
			// Same fields as before (event, ref, status) so the existing success page keeps working
			expect(mockedConnectionManager.sendToConnection).toHaveBeenCalledWith('AB1234', {
				type: 'payment',
				purpose: 'events',
				event: 'Summer Party',
				ref: 'AB1234',
				status: 'SUCCEEDED',
			});
		});

		it('handles event names that contain a dash', async () => {
			bancontactResponds(succeeded('AB1234-Quiz - editie 2'));
			mockedParticipants.getParticipantByUserCode.mockResolvedValue({ ...participant });
			mockedEvents.getEvent.mockResolvedValue({ ...qrEvent, Type: 'Food' });

			await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(mockedParticipants.getParticipantByUserCode).toHaveBeenCalledWith('Quiz - editie 2', 'AB1234');
		});

		it('does not create a QR for a non-QR event, but still emails and notifies', async () => {
			bancontactResponds(succeeded());
			mockedParticipants.getParticipantByUserCode.mockResolvedValue({ ...participant });
			mockedEvents.getEvent.mockResolvedValue({ ...qrEvent, Type: 'Food' });

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(200);
			expect(mockedCreateQRCode).not.toHaveBeenCalled();
			expect(mockedSendParticipantEmail).toHaveBeenCalledWith(expect.objectContaining({ Type: 'Food' }));
			expect(mockedConnectionManager.sendToConnection).toHaveBeenCalledTimes(1);
		});

		it('returns 404 when the participant does not exist', async () => {
			bancontactResponds(succeeded());
			mockedParticipants.getParticipantByUserCode.mockResolvedValue(null);
			mockedEvents.getEvent.mockResolvedValue(qrEvent);

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Participant with user code AB1234 not found for event Summer Party' });
			expect(mockedParticipants.addPayment).not.toHaveBeenCalled();
			expect(mockedConnectionManager.sendToConnection).not.toHaveBeenCalled();
		});

		it('returns 404 (not a crash) when the event does not exist', async () => {
			bancontactResponds(succeeded());
			mockedParticipants.getParticipantByUserCode.mockResolvedValue({ ...participant });
			mockedEvents.getEvent.mockResolvedValue(null as any);

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Event Summer Party not found' });
			expect(mockedParticipants.addPayment).not.toHaveBeenCalled();
		});

		it('returns 400 for a payment that is not an event payment (e.g. a table order)', async () => {
			bancontactResponds({ body: { paymentId: 'pay-1', status: 'SUCCEEDED', amount: 1100, reference: 'order-1', description: 'Tafel 7 - order-1' } });

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(400);
			expect(mockedParticipants.addPayment).not.toHaveBeenCalled();
		});

		it('returns 500 when the database fails', async () => {
			bancontactResponds(succeeded());
			mockedParticipants.getParticipantByUserCode.mockRejectedValue(new Error('db down'));
			mockedEvents.getEvent.mockResolvedValue(qrEvent);

			const response = await request(app).post('/api/bancontact/callback/events').send({ paymentId: 'pay-1' });

			expect(response.status).toBe(500);
		});
	});

	describe('POST /api/bancontact/callback/table-ordering', () => {
		const menuItems: any[] = [{ ID: 'beer-1', Name: 'Beer', Price: 3.5, Available: true, Category: 'Drinks' }];
		const order: any = { ID: 'order-1', TableNumber: 7, Items: [{ MenuItemID: 'beer-1', Quantity: 2 }], Status: 'Pending', UpdatedAt: '2026-01-01T00:00:00.000Z' };
		const succeeded = (amount = 700) => ({ body: { paymentId: 'pay-2', status: 'SUCCEEDED', amount, reference: 'order-1', description: 'Tafel 7 - order-1' } });

		beforeEach(() => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);
		});

		it('marks the order Paid, tells the waiters and notifies the customer', async () => {
			bancontactResponds(succeeded());
			mockedOrders.getOrderById.mockResolvedValue({ ...order });

			const response = await request(app).post('/api/bancontact/callback/table-ordering').send({ paymentId: 'pay-2' });

			expect(response.status).toBe(200);
			const saved = mockedOrders.updateOrder.mock.calls[0]![0];
			expect(saved.Status).toBe('Paid');
			expect(saved.UpdatedAt).not.toBe(order.UpdatedAt);
			expect(mockedOrderEvents.emitOrderPaid).toHaveBeenCalledWith(saved);
			expect(mockedConnectionManager.sendToConnection).toHaveBeenCalledWith('order-1', {
				type: 'payment',
				purpose: 'table-ordering',
				orderId: 'order-1',
				ref: 'order-1',
				status: 'SUCCEEDED',
			});
		});

		it('does nothing the second time the same payment comes in', async () => {
			bancontactResponds(succeeded());
			mockedOrders.getOrderById.mockResolvedValue({ ...order, Status: 'Paid' });

			const response = await request(app).post('/api/bancontact/callback/table-ordering').send({ paymentId: 'pay-2' });

			expect(response.status).toBe(200);
			expect(mockedOrders.updateOrder).not.toHaveBeenCalled();
			expect(mockedOrderEvents.emitOrderPaid).not.toHaveBeenCalled();
		});

		it('does not mark the order Paid when less was paid than the order costs', async () => {
			bancontactResponds(succeeded(1));
			mockedOrders.getOrderById.mockResolvedValue({ ...order });

			const response = await request(app).post('/api/bancontact/callback/table-ordering').send({ paymentId: 'pay-2' });

			expect(response.status).toBe(200); // answer anyway, or Bancontact retries for 24h
			expect(mockedOrders.updateOrder).not.toHaveBeenCalled();
			expect(mockedOrderEvents.emitOrderPaid).not.toHaveBeenCalled();
			expect(console.warn).toHaveBeenCalled();
		});

		it('returns 404 when the order does not exist', async () => {
			bancontactResponds(succeeded());
			mockedOrders.getOrderById.mockResolvedValue(null);

			const response = await request(app).post('/api/bancontact/callback/table-ordering').send({ paymentId: 'pay-2' });

			expect(response.status).toBe(404);
			expect(mockedOrders.updateOrder).not.toHaveBeenCalled();
		});
	});

	// ─────────────────────────────── admin ───────────────────────────────

	describe('GET /api/bancontact/payments', () => {
		it('searches SUCCEEDED payments for the requested page', async () => {
			const body = { details: [{ paymentId: 'p1' }], totalElements: 1 };
			const fetchMock = bancontactResponds({ body });

			const response = await request(app).get('/api/bancontact/payments?page=2').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual(body);
			const [url, options] = fetchMock.mock.calls[0];
			expect(url).toBe(`${API}/payments/search?page=2&size=50`);
			expect(options.method).toBe('POST');
			expect(JSON.parse(options.body).paymentStatuses).toEqual(['SUCCEEDED']);
		});

		it('returns 400 for a negative page', async () => {
			const fetchMock = bancontactResponds();

			const response = await request(app).get('/api/bancontact/payments?page=-1').set(AUTH);

			expect(response.status).toBe(400);
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it('returns 401 without a token', async () => {
			const fetchMock = bancontactResponds();

			const response = await request(app).get('/api/bancontact/payments?page=0');

			expect(response.status).toBe(401);
			expect(fetchMock).not.toHaveBeenCalled();
		});

		it('returns 502 when Bancontact returns an error', async () => {
			bancontactResponds({ body: { message: 'Unauthorized' }, status: 401 });

			const response = await request(app).get('/api/bancontact/payments?page=0').set(AUTH);

			expect(response.status).toBe(502);
		});
	});

	describe('GET /api/bancontact/iban/:paymentnumber', () => {
		it('returns only the IBAN', async () => {
			const fetchMock = bancontactResponds({ body: { iban: 'BE68539007547034', name: 'Jane' } });

			const response = await request(app).get('/api/bancontact/iban/pay-123').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ iban: 'BE68539007547034' });
			expect(fetchMock.mock.calls[0][0]).toBe(`${API}/payments/pay-123/debtor/refundIban`);
		});

		it('returns 401 without a token', async () => {
			const fetchMock = bancontactResponds();

			const response = await request(app).get('/api/bancontact/iban/pay-123');

			expect(response.status).toBe(401);
			expect(fetchMock).not.toHaveBeenCalled();
		});
	});
});

describe('bancontact.service getCallbackUrl', () => {
	const original = process.env.PAYCONIQ_CALLBACK_BASE_URL;
	afterEach(() => {
		process.env.PAYCONIQ_CALLBACK_BASE_URL = original;
	});

	it('builds a separate callback URL per purpose and ignores a trailing slash', async () => {
		const { getCallbackUrl } = await import('../services/bancontact.service.js');
		process.env.PAYCONIQ_CALLBACK_BASE_URL = 'https://api.hoevelootens.be/';

		expect(getCallbackUrl('events')).toBe('https://api.hoevelootens.be/api/bancontact/callback/events');
		expect(getCallbackUrl('table-ordering')).toBe('https://api.hoevelootens.be/api/bancontact/callback/table-ordering');
	});

	it('falls back to the default host when the env var is not set', async () => {
		const { getCallbackUrl } = await import('../services/bancontact.service.js');
		delete process.env.PAYCONIQ_CALLBACK_BASE_URL;

		expect(getCallbackUrl('events')).toBe('https://hoeve-lootens.onrender-test.com/api/bancontact/callback/events');
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
