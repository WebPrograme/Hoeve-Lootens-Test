import { z } from 'zod';
import { PayMethods } from '../types/participant.type.js';

export const participantSchema = z.object({
	FirstName: z.string().min(1).max(100),
	LastName: z.string().min(1).max(100),
	Email: z.string().min(1).max(100),
	Phone: z.string().min(1).max(20),
	Address: z.string().min(1).max(200),
	UserCode: z.string().min(1).max(100),
	Event: z.string().min(1).max(100),
	Amount: z.number().nonnegative(),
	Quantity: z.number().int().nonnegative(),
	CreatedAt: z.string(),
	Options: z.record(z.any(), z.any()).optional(),
	PayMethod: z.enum(PayMethods),
	PayDate: z.string(),
});

export const participantFreeSchema = z.object({
	Event: z.string().min(1).max(100),
	Amount: z.number().int().nonnegative(),
	Worth: z.number().nonnegative(),
});

export const participantUserCodeSchema = z.object({
	UserCode: z.string().min(1).max(100),
	Event: z.string().min(1).max(100),
});

export const participantEmailSchema = z.object({
	Email: z.string().min(1).max(100),
	Event: z.string().min(1).max(100),
});

export const participantPaymentSchema = z.object({
	UserCode: z.string().min(1).max(100),
	EventName: z.string().min(1).max(100),
	PayMethod: z.enum(PayMethods),
	PayDate: z.string(),
});

export const participantQRSchema = z.object({
	UserCode: z.string().min(1).max(100),
	Event: z.string().min(1).max(100),
	AddScans: z.number().int().nonnegative(),
});

export default {
	participantSchema,
	participantFreeSchema,
	participantUserCodeSchema,
	participantEmailSchema,
	participantPaymentSchema,
	participantQRSchema,
};
