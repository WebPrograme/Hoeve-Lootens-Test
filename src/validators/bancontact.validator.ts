import { z } from 'zod';
import type { OrderID } from '../types/table-ordering.type.js';

export const createQrEventsSchema = z.object({
	Amount: z.number().nonnegative(),
	UserCode: z.string().min(1).max(100),
	Event: z.string().min(1).max(100),
});

// Amount is no longer accepted from the client: the server calculates it from the order
export const createQrTableOrderingSchema = z.object({
	OrderID: z.custom<OrderID>((val) => typeof val === 'string' && /^[a-zA-Z0-9]+-[a-zA-Z0-9]+$/.test(val)),
});

export const purposeParamsSchema = z.object({
	purpose: z.enum(['events', 'table-ordering']),
});

// Bancontact's callback: we only use the payment ID and look the rest up ourselves
export const callbackSchema = z.object({
	paymentId: z.string().min(1).max(100),
});

export const paymentsQuerySchema = z.object({
	page: z.preprocess((val) => parseInt(val as string, 10), z.number().int().nonnegative().default(0)),
});

export const ibanParamsSchema = z.object({
	paymentnumber: z.string().min(1).max(100),
});

export default { createQrEventsSchema, createQrTableOrderingSchema, purposeParamsSchema, callbackSchema, paymentsQuerySchema, ibanParamsSchema };
