// src/tests/table-ordering.services.test.ts
// Unit tests for the menu and orders services (repository mocked).

import repo from '../repositories/table-ordering.repository.js';
import menuService from '../services/table-ordering/menu.service.js';
import ordersService from '../services/table-ordering/orders.service.js';

jest.mock('../repositories/table-ordering.repository.js');

const mockedRepo = repo as jest.Mocked<typeof repo>;

const beer: any = { ID: 'beer-1', Name: 'Beer', Price: 3, Available: true, Category: 'Drinks' };
const wine: any = { ID: 'wine-1', Name: 'Wine', Price: 5, Available: false, Category: 'Drinks' };
const fries: any = { ID: 'fries-1', Name: 'Fries', Price: 4, Available: true, Category: 'Food' };

const order = (id: string, Status: string): any => ({ ID: id, TableNumber: 1, Items: [], Status, CreatedAt: '', UpdatedAt: '' });

describe('menu.service', () => {
	beforeEach(() => jest.clearAllMocks());

	describe('getMenu', () => {
		it('groups every item by category (Firebase returns an object keyed by ID)', async () => {
			mockedRepo.getMenuItems.mockResolvedValue({ 'beer-1': beer, 'wine-1': wine, 'fries-1': fries } as any);

			const menu = await menuService.getMenu();

			expect(menu).toEqual({ Items: { Drinks: [beer, wine], Food: [fries] } });
		});

		it('also works when the repo returns an array', async () => {
			mockedRepo.getMenuItems.mockResolvedValue([beer, fries]);

			expect(await menuService.getMenu()).toEqual({ Items: { Drinks: [beer], Food: [fries] } });
		});

		// Firebase returns null for an empty node
		it('returns an empty menu when there are no menu items yet', async () => {
			mockedRepo.getMenuItems.mockResolvedValue(null as any);

			expect(await menuService.getMenu()).toEqual({ Items: {} });
		});
	});

	describe('getAvailableMenuItems', () => {
		it('skips unavailable items', async () => {
			mockedRepo.getMenuItems.mockResolvedValue({ 'beer-1': beer, 'wine-1': wine, 'fries-1': fries } as any);

			const menu = await menuService.getAvailableMenuItems();

			expect(menu).toEqual({ Items: { Drinks: [beer], Food: [fries] } });
		});

		it('returns an empty menu when there are no menu items yet', async () => {
			mockedRepo.getMenuItems.mockResolvedValue(null as any);

			expect(await menuService.getAvailableMenuItems()).toEqual({ Items: {} });
		});

		it('does not create a category whose items are all unavailable', async () => {
			mockedRepo.getMenuItems.mockResolvedValue([wine]);

			expect(await menuService.getAvailableMenuItems()).toEqual({ Items: {} });
		});
	});

	describe('getMenuItemById', () => {
		it('returns the item', async () => {
			mockedRepo.getMenuItem.mockResolvedValue(beer);
			expect(await menuService.getMenuItemById('beer-1')).toBe(beer);
			expect(mockedRepo.getMenuItem).toHaveBeenCalledWith('beer-1');
		});

		it('normalises undefined to null', async () => {
			mockedRepo.getMenuItem.mockResolvedValue(undefined as any);
			expect(await menuService.getMenuItemById('x-1')).toBeNull();
		});
	});

	it('passes add / update / delete / flattened straight through to the repository', async () => {
		mockedRepo.addMenuItem.mockResolvedValue(beer);
		mockedRepo.updateMenuItem.mockResolvedValue(beer);
		mockedRepo.getMenuItems.mockResolvedValue([beer]);

		expect(await menuService.addMenuItem(beer)).toBe(beer);
		expect(await menuService.updateMenuItem(beer)).toBe(beer);
		await menuService.deleteMenuItem('beer-1');
		expect(await menuService.getFlattenedMenuItems()).toEqual([beer]);

		expect(mockedRepo.addMenuItem).toHaveBeenCalledWith(beer);
		expect(mockedRepo.updateMenuItem).toHaveBeenCalledWith(beer);
		expect(mockedRepo.deleteMenuItem).toHaveBeenCalledWith('beer-1');
	});
});

describe('orders.service', () => {
	beforeEach(() => jest.clearAllMocks());

	it('getAllOrders turns the Firebase object into an array', async () => {
		const a = order('a-1', 'Pending');
		const b = order('b-1', 'Paid');
		mockedRepo.getOrders.mockResolvedValue({ 'a-1': a, 'b-1': b });

		expect(await ordersService.getAllOrders()).toEqual([a, b]);
	});

	it('getPaidOrders only returns Paid orders', async () => {
		const a = order('a-1', 'Pending');
		mockedRepo.getOrders.mockResolvedValue({ 'a-1': a, 'b-1': order('b-1', 'Paid'), 'c-1': order('c-1', 'Completed') });

		expect(await ordersService.getPaidOrders()).toEqual([order('b-1', 'Paid')]);
	});

	// Firebase returns null for an empty node, e.g. at the start of the evening
	it('returns empty lists when there are no orders yet', async () => {
		mockedRepo.getOrders.mockResolvedValue(null as any);

		expect(await ordersService.getAllOrders()).toEqual([]);
		expect(await ordersService.getPaidOrders()).toEqual([]);
	});

	it('getOrderById normalises a missing order to null', async () => {
		mockedRepo.getOrderById.mockResolvedValue(undefined as any);
		expect(await ordersService.getOrderById('x-1')).toBeNull();
	});

	it('passes add / update / delete through to the repository', async () => {
		const a = order('a-1', 'Pending');
		await ordersService.addOrder(a);
		await ordersService.updateOrder(a);
		await ordersService.deleteOrder('a-1');

		expect(mockedRepo.addOrder).toHaveBeenCalledWith(a);
		expect(mockedRepo.updateOrder).toHaveBeenCalledWith(a);
		expect(mockedRepo.deleteOrder).toHaveBeenCalledWith('a-1');
	});
});

describe('orders.service calculateOrderTotal', () => {
	beforeEach(() => jest.clearAllMocks());

	const withItems = (Items: any[]): any => ({ ...order('a-1', 'Pending'), Items });

	it('adds up price × quantity in cents', async () => {
		mockedRepo.getMenuItems.mockResolvedValue({ 'beer-1': { ...beer, Price: 3.5 }, 'fries-1': fries } as any);

		const total = await ordersService.calculateOrderTotal(
			withItems([
				{ MenuItemID: 'beer-1', Quantity: 3 },
				{ MenuItemID: 'fries-1', Quantity: 2 },
			]),
		);

		expect(total).toBe(1850); // 3 × 3.50 + 2 × 4.00
	});

	it('avoids floating point errors (19.99 → 1999 cents)', async () => {
		mockedRepo.getMenuItems.mockResolvedValue([{ ...beer, Price: 19.99 }]);

		expect(await ordersService.calculateOrderTotal(withItems([{ MenuItemID: 'beer-1', Quantity: 3 }]))).toBe(5997);
	});

	it('also charges for items that became unavailable after ordering', async () => {
		mockedRepo.getMenuItems.mockResolvedValue([wine]);

		expect(await ordersService.calculateOrderTotal(withItems([{ MenuItemID: 'wine-1', Quantity: 1 }]))).toBe(500);
	});

	it('throws a 400 when an item is not on the menu', async () => {
		mockedRepo.getMenuItems.mockResolvedValue([beer]);

		await expect(ordersService.calculateOrderTotal(withItems([{ MenuItemID: 'ghost-1', Quantity: 1 }]))).rejects.toMatchObject({
			statusCode: 400,
			message: 'Menu item with ID ghost-1 not found',
		});
	});

	it('throws a 400 instead of crashing when the menu is empty', async () => {
		mockedRepo.getMenuItems.mockResolvedValue(null as any);

		await expect(ordersService.calculateOrderTotal(withItems([{ MenuItemID: 'beer-1', Quantity: 1 }]))).rejects.toMatchObject({ statusCode: 400 });
	});

	it('returns 0 for an order without items', async () => {
		mockedRepo.getMenuItems.mockResolvedValue([beer]);

		expect(await ordersService.calculateOrderTotal(withItems([]))).toBe(0);
	});
});
