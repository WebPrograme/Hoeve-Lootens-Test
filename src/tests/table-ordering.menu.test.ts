// src/tests/table-ordering.menu.test.ts

import request from 'supertest';
import app, { server } from '../index.js';
import menuService from '../services/table-ordering/menu.service.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/table-ordering/menu.service.js');
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../middleware/auth.js', () => {
	const { UnauthorizedError } = jest.requireActual('../errors.js');
	return {
		isAuthenticated: (req: any, res: any, next: any) => (req.headers.authorization === 'Bearer valid-token' ? next() : next(new UnauthorizedError('No token provided'))),
		checkEmail: () => true,
	};
});

const mockedMenu = menuService as jest.Mocked<typeof menuService>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };

const AUTH = { Authorization: 'Bearer valid-token' };

const beer: any = { ID: 'beer-1', Name: 'Beer', Price: 3, Available: true, Category: 'Drinks' };
const { ID: _id, ...newItem } = beer;

describe('Table ordering – Menu API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('GET /api/table-ordering/menu', () => {
		it('returns the full menu without authentication', async () => {
			const menu = { Items: { Drinks: [beer] } };
			mockedMenu.getMenu.mockResolvedValue(menu);

			const response = await request(app).get('/api/table-ordering/menu');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(menu);
		});

		it('returns 500 when the service throws', async () => {
			mockedMenu.getMenu.mockRejectedValue(new Error('db down'));

			const response = await request(app).get('/api/table-ordering/menu');

			expect(response.status).toBe(500);
		});
	});

	describe('GET /api/table-ordering/menu/available', () => {
		it('returns only available items', async () => {
			const menu = { Items: { Drinks: [beer] } };
			mockedMenu.getAvailableMenuItems.mockResolvedValue(menu);

			const response = await request(app).get('/api/table-ordering/menu/available');

			expect(response.status).toBe(200);
			expect(response.body).toEqual(menu);
		});
	});

	describe('POST /api/table-ordering/menu/add', () => {
		it('adds the item with a generated ID and logs it', async () => {
			mockedMenu.addMenuItem.mockImplementation(async (item) => item);

			const response = await request(app).post('/api/table-ordering/menu/add').set(AUTH).send(newItem);

			expect(response.status).toBe(201);
			expect(response.body).toEqual({ message: 'Menu item added successfully' });
			expect(mockedMenu.addMenuItem).toHaveBeenCalledWith({ ...newItem, ID: expect.stringMatching(/^[a-z0-9]+-[a-z0-9]+$/) });
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Category: 'Menu', Action: 'Add Menu Item' }), expect.anything());
		});

		it('returns 500 when the service returns nothing', async () => {
			mockedMenu.addMenuItem.mockResolvedValue(null as any);

			const response = await request(app).post('/api/table-ordering/menu/add').set(AUTH).send(newItem);

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Failed to add menu item' });
			expect(mockedLogger.addLog).not.toHaveBeenCalled();
		});

		it.each([
			['missing Name', { ...newItem, Name: undefined }],
			['negative Price', { ...newItem, Price: -1 }],
			['invalid ImageURL', { ...newItem, ImageURL: 'not a url' }],
			['non-boolean Available', { ...newItem, Available: 'yes' }],
		])('returns 400 for %s', async (_label, body) => {
			const response = await request(app).post('/api/table-ordering/menu/add').set(AUTH).send(body);

			expect(response.status).toBe(400);
			expect(mockedMenu.addMenuItem).not.toHaveBeenCalled();
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).post('/api/table-ordering/menu/add').send(newItem);

			expect(response.status).toBe(401);
			expect(mockedMenu.addMenuItem).not.toHaveBeenCalled();
		});
	});

	describe('POST /api/table-ordering/menu/update', () => {
		it('updates an existing item and logs it', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(beer);
			mockedMenu.updateMenuItem.mockImplementation(async (item) => item);

			const response = await request(app)
				.post('/api/table-ordering/menu/update')
				.set(AUTH)
				.send({ ...beer, Price: 4 });

			expect(response.status).toBe(200);
			expect(mockedMenu.updateMenuItem).toHaveBeenCalledWith({ ...beer, Price: 4 });
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Action: 'Update Menu Item' }), expect.anything());
		});

		it('returns 404 when the item does not exist', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(null);

			const response = await request(app).post('/api/table-ordering/menu/update').set(AUTH).send(beer);

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Menu item with ID beer-1 not found' });
			expect(mockedMenu.updateMenuItem).not.toHaveBeenCalled();
		});

		it('returns 404 when the update returns nothing', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(beer);
			mockedMenu.updateMenuItem.mockResolvedValue(null);

			const response = await request(app).post('/api/table-ordering/menu/update').set(AUTH).send(beer);

			expect(response.status).toBe(404);
		});

		it('returns 400 without an ID', async () => {
			const response = await request(app).post('/api/table-ordering/menu/update').set(AUTH).send(newItem);
			expect(response.status).toBe(400);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).post('/api/table-ordering/menu/update').send(beer);
			expect(response.status).toBe(401);
		});
	});

	describe('DELETE /api/table-ordering/menu/delete/:id', () => {
		it('deletes an existing item and logs it', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(beer);
			mockedMenu.deleteMenuItem.mockResolvedValue(undefined);

			const response = await request(app).delete('/api/table-ordering/menu/delete/beer-1').set(AUTH);

			expect(response.status).toBe(200);
			expect(mockedMenu.deleteMenuItem).toHaveBeenCalledWith('beer-1');
			expect(mockedLogger.addLog).toHaveBeenCalledWith(expect.objectContaining({ Action: 'Delete Menu Item' }), expect.anything());
		});

		it('returns 404 when the item does not exist', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(null);

			const response = await request(app).delete('/api/table-ordering/menu/delete/beer-1').set(AUTH);

			expect(response.status).toBe(404);
			expect(mockedMenu.deleteMenuItem).not.toHaveBeenCalled();
		});

		it('returns 400 for a malformed id', async () => {
			const response = await request(app).delete('/api/table-ordering/menu/delete/beer').set(AUTH);
			expect(response.status).toBe(400);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).delete('/api/table-ordering/menu/delete/beer-1');
			expect(response.status).toBe(401);
		});
	});

	describe('POST /api/table-ordering/menu/set-availability', () => {
		it('saves the item with the new availability, keeping its other fields', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(beer);
			mockedMenu.updateMenuItem.mockImplementation(async (item) => item);

			const response = await request(app).post('/api/table-ordering/menu/set-availability').set(AUTH).send({ ID: 'beer-1', Available: false });

			expect(response.status).toBe(200);
			expect(mockedMenu.updateMenuItem).toHaveBeenCalledWith({ ...beer, Available: false });
		});

		it('returns 404 when the item does not exist', async () => {
			mockedMenu.getMenuItemById.mockResolvedValue(null);

			const response = await request(app).post('/api/table-ordering/menu/set-availability').set(AUTH).send({ ID: 'beer-1', Available: false });

			expect(response.status).toBe(404);
			expect(mockedMenu.updateMenuItem).not.toHaveBeenCalled();
		});

		it('returns 400 when Available is missing', async () => {
			const response = await request(app).post('/api/table-ordering/menu/set-availability').set(AUTH).send({ ID: 'beer-1' });
			expect(response.status).toBe(400);
		});

		it('returns 401 without a token', async () => {
			const response = await request(app).post('/api/table-ordering/menu/set-availability').send({ ID: 'beer-1', Available: false });
			expect(response.status).toBe(401);
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
