import z from 'zod';
import { OrderStatus } from '../types/table-ordering.type.js';

// Menu
export const menuItemIdSchema = z.object({
	id: z.string().regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/),
});

export const addMenuItemSchema = z.object({
	Name: z.string().min(1),
	Price: z.number().min(0),
	ImageURL: z.url().optional(),
	Available: z.boolean(),
	Category: z.string().min(1),
});

export const updateMenuItemSchema = z.object({
	ID: z.string().regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/),
	...addMenuItemSchema.shape,
});

export const setMenuItemAvailabilitySchema = z.object({
	ID: z.string().regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/),
	Available: z.boolean(),
});

// Orders
export const orderIdSchema = z.object({
	id: z.string().regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/),
});

export const addOrderSchema = z.object({
	TableNumber: z.number().int().min(1),
	Items: z
		.array(
			z.object({
				MenuItemID: z.string().regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/),
				Quantity: z.number().int().min(1),
			}),
		)
		.min(1),
	Status: z.literal(OrderStatus.Pending),
});

export const setOrderStatusSchema = z.object({
	ID: z.string().regex(/^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/),
	Status: z.enum(OrderStatus),
});

export default {
	menuItemIdSchema,
	addMenuItemSchema,
	updateMenuItemSchema,
	setMenuItemAvailabilitySchema,
	orderIdSchema,
	addOrderSchema,
	setOrderStatusSchema,
};
