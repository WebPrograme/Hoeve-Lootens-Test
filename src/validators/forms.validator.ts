import { z } from 'zod';

export const addFormSchema = z.object({
	Name: z.string().min(1).max(100),
	Fields: z.record(
		z.string().min(1).max(100),
		z.object({
			Name: z.string().min(1).max(100),
			Type: z.enum(['text', 'email', 'number', 'textarea', 'hidden', 'date', 'tel', 'stars']),
			Label: z.string().min(1).max(100),
			Placeholder: z.string().max(100).optional(),
		}),
	),
	SubmitLabel: z.string().min(1).max(100),
	SuccessMessage: z.string().min(1).max(500),
	ErrorMessage: z.string().min(1).max(500),
	EmailAlert: z
		.object({
			Enabled: z.boolean(),
			Recipient: z.email().optional(),
		})
		.optional(),
});

export const updateFormSchema = z.object({
	ID: z.string().min(1).max(100),
	Name: z.string().min(1).max(100),
	Fields: z.record(
		z.string().min(1).max(100),
		z.object({
			Name: z.string().min(1).max(100),
			Type: z.enum(['text', 'email', 'number', 'textarea', 'hidden', 'date', 'tel', 'stars']),
			Label: z.string().min(1).max(100),
			Placeholder: z.string().max(100).optional(),
		}),
	),
	SubmitLabel: z.string().min(1).max(100),
	SuccessMessage: z.string().min(1).max(500),
	ErrorMessage: z.string().min(1).max(500),
	EmailAlert: z
		.object({
			Enabled: z.boolean(),
			Recipient: z.email().optional(),
		})
		.optional(),
});

export const submitFormSchema = z.object({
	FormId: z.string().min(1).max(100),
	Values: z.record(z.string().min(1).max(100), z.union([z.string(), z.number(), z.boolean()])),
});

export const idSchema = z.object({
	id: z.string().min(1).max(100),
});

export default {
	addFormSchema,
	submitFormSchema,
	idSchema,
	updateFormSchema,
};
