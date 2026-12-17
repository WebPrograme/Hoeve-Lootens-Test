import { z } from 'zod';

export const sendedEmailSchema = z.object({
	count: z.preprocess((value) => parseInt(value as string), z.number().int().min(1).max(100)),
	offset: z.preprocess((value) => parseInt(value as string), z.number().int().min(0)),
});

export const sendedEmailByIdSchema = z.object({
	id: z.uuid(),
});

export const editTemplateSchema = z.object({
	Template: z.object({
		Name: z.string().min(1),
		Subject: z.string().min(1),
		HtmlBody: z.string().min(1),
		LayoutTemplate: z.literal('Basic'),
	}),
	TemplateName: z.string().min(1),
});

export const resendEmailSchema = z.object({
	NewEmail: z.email(),
	HTML: z.string().min(1),
	Subject: z.string().min(1),
	Tag: z.string().min(1),
});
