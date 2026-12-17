import { z } from 'zod';

export const getLogsSchema = z.object({
	page: z.preprocess((value) => parseInt(value as string), z.number().int().min(0)),
});

export const deleteLogSchema = z.object({
	id: z.string().min(1),
});
