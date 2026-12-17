// src/tests/table-ordering.repository.test.ts

import repo from '../repositories/table-ordering.repository.js';
import { db } from '../configs/firebase.js';

jest.mock('../configs/firebase.js', () => ({
	db: { ref: jest.fn() },
}));

const mockedRef = db.ref as jest.Mock;

// Builds a fake Firebase ref whose methods are all jest.fn()
const fakeRef = (value: unknown = null) => {
	const ref = {
		get: jest.fn().mockResolvedValue({ val: () => value }),
		set: jest.fn().mockResolvedValue(undefined),
		update: jest.fn().mockResolvedValue(undefined),
		remove: jest.fn().mockResolvedValue(undefined),
	};
	mockedRef.mockReturnValue(ref);
	return ref;
};

const item: any = { ID: 'beer-1', Name: 'Beer', Price: 3, Available: true, Category: 'Drinks' };
const order: any = { ID: 'order-1', TableNumber: 2, Items: [], Status: 'Pending', CreatedAt: '', UpdatedAt: '' };

describe('table-ordering.repository', () => {
	beforeEach(() => jest.clearAllMocks());

	describe('menu', () => {
		it('getMenuItems reads TableOrdering/Menu/Items', async () => {
			fakeRef({ 'beer-1': item });

			expect(await repo.getMenuItems()).toEqual({ 'beer-1': item });
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Menu/Items');
		});

		it('getMenuItem reads a single item by ID', async () => {
			fakeRef(item);

			expect(await repo.getMenuItem('beer-1')).toEqual(item);
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Menu/Items/beer-1');
		});

		it('addMenuItem sets the item under its ID and returns it', async () => {
			const ref = fakeRef();

			expect(await repo.addMenuItem(item)).toBe(item);
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Menu/Items/beer-1');
			expect(ref.set).toHaveBeenCalledWith(item);
		});

		it('updateMenuItem updates the item under its ID and returns it', async () => {
			const ref = fakeRef();

			expect(await repo.updateMenuItem(item)).toBe(item);
			expect(ref.update).toHaveBeenCalledWith(item);
		});

		it('deleteMenuItem removes the item', async () => {
			const ref = fakeRef();

			await repo.deleteMenuItem('beer-1');
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Menu/Items/beer-1');
			expect(ref.remove).toHaveBeenCalled();
		});
	});

	describe('orders', () => {
		it('getOrders reads TableOrdering/Orders', async () => {
			fakeRef({ 'order-1': order });

			expect(await repo.getOrders()).toEqual({ 'order-1': order });
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Orders');
		});

		it('getOrderById reads a single order', async () => {
			fakeRef(order);

			expect(await repo.getOrderById('order-1')).toEqual(order);
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Orders/order-1');
		});

		it('addOrder sets the order under its ID', async () => {
			const ref = fakeRef();

			await repo.addOrder(order);
			expect(mockedRef).toHaveBeenCalledWith('TableOrdering/Orders/order-1');
			expect(ref.set).toHaveBeenCalledWith(order);
		});

		it('updateOrder updates the order under its ID', async () => {
			const ref = fakeRef();

			await repo.updateOrder(order);
			expect(ref.update).toHaveBeenCalledWith(order);
		});

		it('deleteOrder removes the order', async () => {
			const ref = fakeRef();

			await repo.deleteOrder('order-1');
			expect(ref.remove).toHaveBeenCalled();
		});
	});
});
