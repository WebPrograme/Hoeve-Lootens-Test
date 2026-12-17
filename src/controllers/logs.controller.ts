import type { Request, Response } from 'express';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../errors.js';
import logsService from '../services/logs.service.js';

// Get all logs
export const getLogs = async (req: Request, res: Response) => {
	const page = parseInt(req.query.page as string);
	const count = req.query.count ? parseInt(req.query.count as string) : 50; // Default count is 50

	const [logs, totalCount] = await Promise.all([logsService.getLogs(page, count), logsService.getLogCount()]);
	if (!logs) {
		throw new NotFoundError('No logs found');
	}

	res.status(200).json({ logs, totalCount });
};

// Delete logs by id
export const deleteLog = async (req: Request, res: Response) => {
	const id = req.params.id as string;

	const deletedLog = await logsService.deleteLog(id);
	if (!deletedLog) {
		throw new NotFoundError(`No log found with id ${id}`);
	}

	res.status(200).json({ message: `Log with id ${id} deleted successfully` });
};
