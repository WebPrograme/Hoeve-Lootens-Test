import service from '../../services/table-ordering/orders.service.js';
import menuService from '../../services/table-ordering/menu.service.js';
import logger from '../../helpers/logger.helper.js';
import { generateUniqueID } from '../../helpers/general.helper.js';
import type { Request, Response } from 'express';
import type { Order, OrderStatus, Menu, MenuItem, OrderID } from '../../types/table-ordering.type.js';
import { NotFoundError, AppError } from '../../errors.js';
import orderEvents from '../../websocket/orderEvents.js';

// Get all orders
export const getAllOrders = async (req: Request, res: Response) => {
	const orders = await service.getAllOrders();

	res.status(200).json(orders);
};

// Get all paid orders
export const getPaidOrders = async (req: Request, res: Response) => {
	const paidOrders = await service.getPaidOrders();
	res.status(200).json(paidOrders);
};

// Add order
export const addOrder = async (req: Request, res: Response) => {
	const order: Omit<Order<OrderStatus.Pending>, 'ID'> = req.body;
	const newOrder: Order<OrderStatus.Pending> = {
		...order,
		ID: generateUniqueID(),
		CreatedAt: new Date().toISOString(),
		UpdatedAt: new Date().toISOString(),
	};

	// Check if every item in the order exists in the menu and is available
	const flattenedMenuItems: MenuItem[] = await menuService.getFlattenedMenuItems();
	if (!flattenedMenuItems) {
		throw new AppError(500, 'Menu items not found');
	}

	Object.values(newOrder.Items).forEach((item) => {
		const menuItem = Object.values(flattenedMenuItems).find((menuItem) => menuItem.ID === item.MenuItemID);
		if (!menuItem) {
			throw new AppError(404, `Menu item with ID ${item.MenuItemID} not found`);
		}
		if (!menuItem.Available) {
			throw new AppError(400, `Menu item with ID ${item.MenuItemID} is not available`);
		}
	});

	await service.addOrder(newOrder);

	// Push the new order to every waiter on the admin page
	orderEvents.emitOrderCreated(newOrder);

	// Log the addition of the new order
	logger.addLog(
		{
			Category: 'Orders',
			Action: 'Add Order',
			Description: `Added a new order with ID: ${newOrder.ID}`,
			DeepInfo: { newOrder },
		},
		req,
	);

	res.status(201).json({ message: 'Order added successfully', orderID: newOrder.ID });
};

// Delete order
export const deleteOrder = async (req: Request, res: Response) => {
	const { id } = req.params as { id: OrderID };

	// Validate that the order exists in the database before attempting to delete it
	const existingOrder = await service.getOrderById(id);

	if (!existingOrder) {
		throw new NotFoundError(`Order with ID ${id} not found`);
	}

	await service.deleteOrder(id);

	orderEvents.emitOrderDeleted(id);

	// Log the deletion of the order
	logger.addLog(
		{
			Category: 'Orders',
			Action: 'Delete Order',
			Description: `Deleted order with ID: ${id}`,
			DeepInfo: { deletedOrder: existingOrder },
		},
		req,
	);

	res.status(200).json({ message: 'Order deleted successfully' });
};

// Set order status
export const setOrderStatus = async (req: Request, res: Response) => {
	const { ID, Status } = req.body as { ID: OrderID; Status: OrderStatus };

	// Validate that the order exists in the database before attempting to update it
	const existingOrder = await service.getOrderById(ID);

	if (!existingOrder) {
		throw new NotFoundError(`Order with ID ${ID} not found`);
	}

	// Update the order status
	existingOrder.Status = Status;
	existingOrder.UpdatedAt = new Date().toISOString();

	await service.updateOrder(existingOrder);

	orderEvents.emitOrderUpdated(existingOrder);

	// Log the status update of the order
	logger.addLog(
		{
			Category: 'Orders',
			Action: 'Update Order Status',
			Description: `Updated order status for order with ID: ${ID} to ${Status}`,
			DeepInfo: { updatedOrder: existingOrder },
		},
		req,
	);

	res.status(200).json({ message: 'Order status updated successfully' });
};
