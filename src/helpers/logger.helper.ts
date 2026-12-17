import { firestore } from '../configs/firebase.js';
import { Timestamp, FieldValue } from 'firebase-admin/firestore';
import type { Request } from 'express';
import { LogCategory, type LogEntry, type NewLogEntry } from '../types/logger.type.js';
import type { DecodedIdToken } from 'firebase-admin/auth';

// Get all logs from the Logs collection, ordered by CreatedAt in descending order
export const getAllLogs = async (page: number, size: number): Promise<{ logs: LogEntry[]; totalCount: number }> => {
	const logsRef = firestore.collection('Logs').orderBy('CreatedAt', 'desc');

	// Apply pagination
	const paginatedRef = logsRef.limit(size).offset((page - 1) * size);

	// Fetch the logs and total count
	const [logsSnapshot, totalCountSnapshot] = await Promise.all([paginatedRef.get(), logsRef.count().get()]);
	const logs: LogEntry[] = logsSnapshot.docs.map((doc) => ({
		ID: doc.id,
		...(doc.data() as Omit<LogEntry, 'ID'>),
	}));

	const totalCount = totalCountSnapshot.data().count;

	return { logs, totalCount };
};

// Add a new log entry to the Logs collection
export const addLog = async (log: NewLogEntry, req: Request | undefined = undefined): Promise<void> => {
	const user = req?.body?.user as DecodedIdToken | undefined;

	await Promise.all([
		firestore.collection('Logs').add({
			Category: log.Category,
			Action: log.Action,
			Description: log.Description,
			DeepInfo: log.DeepInfo ? { ...log.DeepInfo, CreatedBy: user?.name || user?.email || 'Unknown' } : undefined,
			CreatedAt: Timestamp.fromDate(new Date()),
			ExpiryDate: Timestamp.fromDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)), // Set expiry date to 30 days from now}
		}),
		updateLogCount(1), // Increment log count
	]).catch((error) => {
		console.error('Error adding log entry:', error);
		throw new Error('Failed to add log entry');
	});
};

// Update the log count in the LogsCount document
export const updateLogCount = async (increment: number = 1): Promise<void> => {
	const logCountRef = firestore.collection('LogsCount').doc('LogsCount');
	await logCountRef.set({ Count: FieldValue.increment(increment) }, { merge: true });
};

// Delete a log entry from the Logs collection by ID
export const deleteLog = async (logId: string): Promise<void> => {
	await Promise.all([
		firestore.collection('Logs').doc(logId).delete(),
		updateLogCount(-1), // Decrement log count
	]);
};

export default {
	getAllLogs,
	addLog,
	updateLogCount,
	deleteLog,
};
