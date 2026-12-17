import repo from '../../repositories/table-ordering.repository.js';
import menuService from './menu.service.js';
import { AppError } from '../../errors.js';
import type { Order, OrderStatus, OrderID, MenuItem } from '../../types/table-ordering.type.js';

// Get all orders
export const getAllOrders = async (): Promise<Order<OrderStatus>[] | null> => {
	const orders: { [key: string]: Order<OrderStatus> } = await repo.getOrders();
	return Array.from(Object.values(orders ?? {}));
};

// Get all paid orders
export const getPaidOrders = async (): Promise<Order<OrderStatus.Paid>[]> => {
	const orders: { [key: string]: Order<OrderStatus> } = await repo.getOrders();
	return Array.from(Object.values(orders ?? {})).filter((order): order is Order<OrderStatus.Paid> => order.Status === 'Paid');
};

// Get order by ID
export const getOrderById = async (id: OrderID): Promise<Order<OrderStatus> | null> => {
	const order: Order<OrderStatus> | null = await repo.getOrderById(id);
	return order || null;
};

// Add order
export const addOrder = async (order: Order<OrderStatus.Pending>): Promise<void> => {
	await repo.addOrder(order);
};

// Delete order
export const deleteOrder = async (id: OrderID): Promise<void> => {
	await repo.deleteOrder(id);
};

// Update order
export const updateOrder = async (order: Order<OrderStatus>): Promise<void> => {
	await repo.updateOrder(order);
};

// Total price of an order in cents, based on the current menu prices
export const calculateOrderTotal = async (order: Order<OrderStatus>): Promise<number> => {
	const menuItems: MenuItem[] = Object.values((await menuService.getFlattenedMenuItems()) ?? {});

	return order.Items.reduce((total, item) => {
		const menuItem = menuItems.find((menuItem) => menuItem.ID === item.MenuItemID);
		if (!menuItem) {
			throw new AppError(400, `Menu item with ID ${item.MenuItemID} not found`);
		}
		// Round per item so 19.99 becomes 1999 cents, not 1998.9999
		return total + Math.round(menuItem.Price * 100) * item.Quantity;
	}, 0);
};

export default { getAllOrders, getPaidOrders, addOrder, getOrderById, deleteOrder, updateOrder, calculateOrderTotal };
