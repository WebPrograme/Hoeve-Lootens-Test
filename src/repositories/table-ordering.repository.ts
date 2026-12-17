import { db } from '../configs/firebase.js';
import type { Menu, MenuItem, MenuCategory, Order, OrderStatus, OrderID } from '../types/table-ordering.type.js';

// MENU
// Get all menu items
const getMenuItems = async (): Promise<MenuItem[]> => {
	const menuItems: MenuItem[] = await db
		.ref('TableOrdering/Menu/Items')
		.get()
		.then((snapshot) => snapshot.val());
	return menuItems;
};

// Get a menu item by ID
const getMenuItem = async (id: string): Promise<MenuItem | null> => {
	const menuItem: MenuItem | null = await db
		.ref(`TableOrdering/Menu/Items/${id}`)
		.get()
		.then((snapshot) => snapshot.val());
	return menuItem;
};

// Add a new menu item
const addMenuItem = async (menuItem: MenuItem): Promise<MenuItem> => {
	await db.ref(`TableOrdering/Menu/Items/${menuItem.ID}`).set(menuItem);
	return menuItem;
};

// Update a menu item
const updateMenuItem = async (menuItem: MenuItem): Promise<MenuItem | null> => {
	await db.ref(`TableOrdering/Menu/Items/${menuItem.ID}`).update(menuItem);
	return menuItem;
};

// Delete a menu item
const deleteMenuItem = async (id: string): Promise<void> => {
	await db.ref(`TableOrdering/Menu/Items/${id}`).remove();
};

// ORDERS
// Get all orders
const getOrders = async (): Promise<{ [key: string]: Order<OrderStatus> }> => {
	const orders: { [key: string]: Order<OrderStatus> } = {};
	const ordersData = await db
		.ref('TableOrdering/Orders')
		.get()
		.then((snapshot) => snapshot.val());

	return ordersData;
};

// Get a specific order by ID
const getOrderById = async (id: OrderID): Promise<Order<OrderStatus> | null> => {
	const order: Order<OrderStatus> | null = await db
		.ref(`TableOrdering/Orders/${id}`)
		.get()
		.then((snapshot) => snapshot.val());
	return order;
};

// Add a new order
const addOrder = async (order: Order<OrderStatus.Pending>): Promise<void> => {
	await db.ref(`TableOrdering/Orders/${order.ID}`).set(order);
};

// Delete an order
const deleteOrder = async (id: OrderID): Promise<void> => {
	await db.ref(`TableOrdering/Orders/${id}`).remove();
};

// Update an order
const updateOrder = async (order: Order<OrderStatus>): Promise<void> => {
	await db.ref(`TableOrdering/Orders/${order.ID}`).update(order);
};

export default { getMenuItems, getMenuItem, addMenuItem, updateMenuItem, deleteMenuItem, getOrders, getOrderById, addOrder, deleteOrder, updateOrder };
