import { z } from 'zod';

export const photoUploadSchema = z.object({
	URL: z.string().min(1),
	Filename: z.string().min(1),
});

export const photoRemoveSchema = z.object({
	id: z.string().min(1).max(100),
});
