// src/tests/table-ordering.orders.test.ts

import request from 'supertest';
import app, { server } from '../index.js';
import ordersService from '../services/table-ordering/orders.service.js';
import menuService from '../services/table-ordering/menu.service.js';
import orderEvents from '../websocket/orderEvents.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/table-ordering/orders.service.js');
jest.mock('../services/table-ordering/menu.service.js');
jest.mock('../websocket/orderEvents.js', () => ({
	__esModule: true,
	default: {
		emitOrderCreated: jest.fn(),
		emitOrderUpdated: jest.fn(),
		emitOrderDeleted: jest.fn(),
	},
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));
// Fake auth: only requests with "Bearer valid-token" get through, so we can test which routes are protected
jest.mock('../middleware/auth.js', () => {
	const { UnauthorizedError } = jest.requireActual('../errors.js');
	return {
		isAuthenticated: (req: any, res: any, next: any) => (req.headers.authorization === 'Bearer valid-token' ? next() : next(new UnauthorizedError('No token provided'))),
		checkEmail: () => true,
	};
});

const mockedOrders = ordersService as jest.Mocked<typeof ordersService>;
const mockedMenu = menuService as jest.Mocked<typeof menuService>;
const mockedEvents = orderEvents as jest.Mocked<typeof orderEvents>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };

const AUTH = { Authorization: 'Bearer valid-token' };

const menuItems: any[] = [
	{ ID: 'beer-1', Name: 'Beer', Description: 'Cold', Price: 3, Available: true, Category: 'Drinks' },
	{ ID: 'wine-1', Name: 'Wine', Description: 'Red', Price: 5, Available: false, Category: 'Drinks' },
];

const existingOrder: any = {
	ID: 'order-1',
	TableNumber: 3,
	Items: [{ MenuItemID: 'beer-1', Quantity: 2 }],
	Status: 'Pending',
	CreatedAt: '2026-01-01T10:00:00.000Z',
	UpdatedAt: '2026-01-01T10:00:00.000Z',
};

describe('Table ordering – Orders API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/table-ordering/orders', () => {
		it('returns all orders for an authenticated user', async () => {
			mockedOrders.getAllOrders.mockResolvedValue([existingOrder]);

			const response = await request(app).get('/api/table-ordering/orders').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual([existingOrder]);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).get('/api/table-ordering/orders');

			expect(response.status).toBe(401);
			expect(mockedOrders.getAllOrders).not.toHaveBeenCalled();
		});

		it('returns 500 when the service throws', async () => {
			mockedOrders.getAllOrders.mockRejectedValue(new Error('db down'));

			const response = await request(app).get('/api/table-ordering/orders').set(AUTH);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('GET /api/table-ordering/orders/paid', () => {
		it('returns paid orders for an authenticated user', async () => {
			mockedOrders.getPaidOrders.mockResolvedValue([existingOrder]);

			const response = await request(app).get('/api/table-ordering/orders/paid').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual([existingOrder]);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).get('/api/table-ordering/orders/paid');
			expect(response.status).toBe(401);
		});
	});

	describe('POST /api/table-ordering/orders/add', () => {
		const validOrder = { TableNumber: 5, Items: [{ MenuItemID: 'beer-1', Quantity: 2 }], Status: 'Pending' };

		it('creates the order, logs it and broadcasts it to the waiters', async () => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);
			mockedOrders.addOrder.mockResolvedValue(undefined);

			const response = await request(app).post('/api/table-ordering/orders/add').send(validOrder);

			expect(response.status).toBe(201);
			expect(response.body).toEqual({ message: 'Order added successfully', orderID: expect.stringMatching(/^[a-z0-9]+-[a-z0-9]+$/) });

			const saved = mockedOrders.addOrder.mock.calls[0]![0];
			expect(saved).toEqual(
				expect.objectContaining({
					TableNumber: 5,
					Items: validOrder.Items,
					Status: 'Pending',
					ID: expect.stringMatching(/^[a-z0-9]+-[a-z0-9]+$/),
					CreatedAt: expect.any(String),
					UpdatedAt: expect.any(String),
				}),
			);
			expect(mockedEvents.emitOrderCreated).toHaveBeenCalledWith(saved);
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Category: 'Orders', Action: 'Add Order' }), expect.anything());
		});

		it('does not require authentication (customers place orders)', async () => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);

			const response = await request(app).post('/api/table-ordering/orders/add').send(validOrder);

			expect(response.status).toBe(201);
		});

		it('returns 404 and does not save or broadcast when a menu item does not exist', async () => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);

			const response = await request(app)
				.post('/api/table-ordering/orders/add')
				.send({ TableNumber: 5, Items: [{ MenuItemID: 'ghost-1', Quantity: 1 }], Status: 'Pending' });

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Menu item with ID ghost-1 not found' });
			expect(mockedOrders.addOrder).not.toHaveBeenCalled();
			expect(mockedEvents.emitOrderCreated).not.toHaveBeenCalled();
		});

		it('returns 400 when a menu item is not available', async () => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);

			const response = await request(app)
				.post('/api/table-ordering/orders/add')
				.send({ TableNumber: 5, Items: [{ MenuItemID: 'wine-1', Quantity: 1 }], Status: 'Pending' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Menu item with ID wine-1 is not available' });
			expect(mockedOrders.addOrder).not.toHaveBeenCalled();
		});

		it('returns 500 when the menu cannot be loaded', async () => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(null as any);

			const response = await request(app).post('/api/table-ordering/orders/add').send(validOrder);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Menu items not found' });
		});

		it.each([
			['missing TableNumber', { Items: validOrder.Items }],
			['TableNumber 0', { ...validOrder, TableNumber: 0 }],
			['non-integer TableNumber', { ...validOrder, TableNumber: 2.5 }],
			['empty Items', { ...validOrder, Items: [] }],
			['Quantity 0', { ...validOrder, Items: [{ MenuItemID: 'beer-1', Quantity: 0 }] }],
			['malformed MenuItemID', { ...validOrder, Items: [{ MenuItemID: 'beer', Quantity: 1 }] }],
		])('returns 400 for %s', async (_label, body) => {
			const response = await request(app).post('/api/table-ordering/orders/add').send(body);

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedMenu.getFlattenedMenuItems).not.toHaveBeenCalled();
		});

		// A customer must not be able to create an order that is already Paid/Completed
		it.each(['Paid', 'Started', 'Completed', 'Deleted'])('always saves a new order as Pending, even when the client sends Status "%s"', async (Status) => {
			mockedMenu.getFlattenedMenuItems.mockResolvedValue(menuItems);

			const response = await request(app)
				.post('/api/table-ordering/orders/add')
				.send({ ...validOrder, Status });

			// Rejecting the request (400) is also fine; what matters is that no non-Pending order is saved or broadcast
			if (response.status === 201) {
				expect(mockedOrders.addOrder.mock.calls[0]![0].Status).toBe('Pending');
				expect(mockedEvents.emitOrderCreated.mock.calls[0]![0].Status).toBe('Pending');
			} else {
				expect(response.status).toBe(400);
				expect(mockedOrders.addOrder).not.toHaveBeenCalled();
			}
		});
	});

	describe('POST /api/table-ordering/orders/set-status', () => {
		it('updates the status, bumps UpdatedAt, logs and broadcasts the updated order', async () => {
			mockedOrders.getOrderById.mockResolvedValue({ ...existingOrder });
			mockedOrders.updateOrder.mockResolvedValue(undefined);

			const response = await request(app).post('/api/table-ordering/orders/set-status').set(AUTH).send({ ID: 'order-1', Status: 'Started' });

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Order status updated successfully' });

			const updated = mockedOrders.updateOrder.mock.calls[0]![0];
			expect(updated.Status).toBe('Started');
			expect(updated.UpdatedAt).not.toBe(existingOrder.UpdatedAt);
			expect(mockedEvents.emitOrderUpdated).toHaveBeenCalledWith(updated);
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Action: 'Update Order Status' }), expect.anything());
		});

		it('returns 404 when the order does not exist', async () => {
			mockedOrders.getOrderById.mockResolvedValue(null);

			const response = await request(app).post('/api/table-ordering/orders/set-status').set(AUTH).send({ ID: 'order-9', Status: 'Started' });

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Order with ID order-9 not found' });
			expect(mockedOrders.updateOrder).not.toHaveBeenCalled();
			expect(mockedEvents.emitOrderUpdated).not.toHaveBeenCalled();
		});

		it('returns 400 for an unknown status', async () => {
			const response = await request(app).post('/api/table-ordering/orders/set-status').set(AUTH).send({ ID: 'order-1', Status: 'Eaten' });

			expect(response.status).toBe(400);
			expect(mockedOrders.getOrderById).not.toHaveBeenCalled();
		});

		it('returns 401 without a token, so customers cannot mark their own order as Paid', async () => {
			const response = await request(app).post('/api/table-ordering/orders/set-status').send({ ID: 'order-1', Status: 'Paid' });

			expect(response.status).toBe(401);
			expect(mockedOrders.getOrderById).not.toHaveBeenCalled();
			expect(mockedOrders.updateOrder).not.toHaveBeenCalled();
			expect(mockedEvents.emitOrderUpdated).not.toHaveBeenCalled();
		});
	});

	describe('DELETE /api/table-ordering/orders/delete/:id', () => {
		it('deletes the order, logs and broadcasts the deletion', async () => {
			mockedOrders.getOrderById.mockResolvedValue(existingOrder);
			mockedOrders.deleteOrder.mockResolvedValue(undefined);

			const response = await request(app).delete('/api/table-ordering/orders/delete/order-1').set(AUTH);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Order deleted successfully' });
			expect(mockedOrders.deleteOrder).toHaveBeenCalledWith('order-1');
			expect(mockedEvents.emitOrderDeleted).toHaveBeenCalledWith('order-1');
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Action: 'Delete Order' }), expect.anything());
		});

		it('returns 404 when the order does not exist', async () => {
			mockedOrders.getOrderById.mockResolvedValue(null);

			const response = await request(app).delete('/api/table-ordering/orders/delete/order-9').set(AUTH);

			expect(response.status).toBe(404);
			expect(mockedOrders.deleteOrder).not.toHaveBeenCalled();
			expect(mockedEvents.emitOrderDeleted).not.toHaveBeenCalled();
		});

		it('returns 400 for a malformed id', async () => {
			const response = await request(app).delete('/api/table-ordering/orders/delete/notanid').set(AUTH);
			expect(response.status).toBe(400);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).delete('/api/table-ordering/orders/delete/order-1');
			expect(response.status).toBe(401);
			expect(mockedOrders.deleteOrder).not.toHaveBeenCalled();
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
