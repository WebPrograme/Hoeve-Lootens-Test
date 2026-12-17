import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError } from '../errors.js';

export const validate = (schema: z.ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
	const result = schema.safeParse(req.body);

	if (!result.success) {
		throw new ValidationError('Validation failed');
	}

	req.body = result.data;
	next();
};

export const validateParams = (schema: z.ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
	const result = schema.safeParse(req.params);

	if (!result.success) {
		throw new ValidationError('Validation failed');
	}

	req.params = result.data as Record<string, string>;
	next();
};

export const validateQuery = (schema: z.ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
	const result = schema.safeParse(req.query);

	if (!result.success) {
		throw new ValidationError('Validation failed');
	}

	next();
};
