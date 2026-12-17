// src/tests/logger.helper.test.ts
//
// Unit tests for the Firestore-backed logger helper. All other test files mock
// `../helpers/logger.helper.js` entirely, so this is the only place the real
// `addLog` / `getAllLogs` / `updateLogCount` / `deleteLog` logic (including the
// `CreatedBy` attribution added from the optional `req` argument) is exercised.

import logger from '../helpers/logger.helper.js';
import { firestore } from '../configs/firebase.js';
import { Timestamp, FieldValue } from 'firebase-admin/firestore';
import type { Request } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';

jest.mock('../configs/firebase.js', () => ({
	firestore: { collection: jest.fn() },
}));

// Override the blanket `firebase-admin/firestore` mock from jest.setup.js (which only
// stubs `getFirestore`) so `Timestamp.fromDate` and `FieldValue.increment` are usable here.
jest.mock('firebase-admin/firestore', () => ({
	getFirestore: jest.fn(),
	Timestamp: { fromDate: jest.fn((date: Date) => ({ __isTimestamp: true, iso: date.toISOString() })) },
	FieldValue: { increment: jest.fn((n: number) => ({ __isIncrement: true, amount: n })) },
}));

const mockedCollection = firestore.collection as jest.Mock;
const mockedFromDate = Timestamp.fromDate as jest.Mock;
const mockedIncrement = FieldValue.increment as jest.Mock;

const fakeReq = (user?: Partial<DecodedIdToken>): Request => ({ body: { user } }) as unknown as Request;

describe('logger.helper', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe('addLog', () => {
		const setupAddMocks = () => {
			const add = jest.fn().mockResolvedValue(undefined);
			const set = jest.fn().mockResolvedValue(undefined);
			mockedCollection.mockImplementation((name: string) => {
				if (name === 'Logs') return { add };
				if (name === 'LogsCount') return { doc: jest.fn().mockReturnValue({ set }) };
				throw new Error(`Unexpected collection: ${name}`);
			});
			return { add, set };
		};

		it('stores the log fields, stamps CreatedAt/ExpiryDate via Timestamp.fromDate, and increments the log count', async () => {
			const { add, set } = setupAddMocks();

			await logger.addLog({ Category: 'General' as any, Action: 'Did Thing', Description: 'A thing happened', DeepInfo: { foo: 'bar' } });

			expect(add).toHaveBeenCalledTimes(1);
			const written = add.mock.calls[0][0];
			expect(written.Category).toBe('General');
			expect(written.Action).toBe('Did Thing');
			expect(written.Description).toBe('A thing happened');
			expect(mockedFromDate).toHaveBeenCalledTimes(2); // CreatedAt + ExpiryDate
			expect(written.CreatedAt).toEqual({ __isTimestamp: true, iso: expect.any(String) });
			expect(written.ExpiryDate).toEqual({ __isTimestamp: true, iso: expect.any(String) });
			expect(mockedIncrement).toHaveBeenCalledWith(1);
			expect(set).toHaveBeenCalledWith({ Count: { __isIncrement: true, amount: 1 } }, { merge: true });
		});

		it('attaches CreatedBy from req.body.user.name when a req with a named user is provided', async () => {
			const { add } = setupAddMocks();

			await logger.addLog(
				{ Category: 'Events' as any, Action: 'Create Event', Description: 'desc', DeepInfo: { newEvent: {} } },
				fakeReq({ name: 'Jane Doe', email: 'jane@example.com' }),
			);

			expect(add.mock.calls[0][0].DeepInfo).toEqual({ newEvent: {}, CreatedBy: 'Jane Doe' });
		});

		it('falls back to req.body.user.email when the user has no name', async () => {
			const { add } = setupAddMocks();

			await logger.addLog({ Category: 'Events' as any, Action: 'Create Event', Description: 'desc', DeepInfo: {} }, fakeReq({ email: 'jane@example.com' }));

			expect(add.mock.calls[0][0].DeepInfo).toEqual({ CreatedBy: 'jane@example.com' });
		});

		it("falls back to 'Unknown' when no req is provided", async () => {
			const { add } = setupAddMocks();

			await logger.addLog({ Category: 'Events' as any, Action: 'Create Event', Description: 'desc', DeepInfo: {} });

			expect(add.mock.calls[0][0].DeepInfo).toEqual({ CreatedBy: 'Unknown' });
		});

		it("falls back to 'Unknown' when req is provided but has no authenticated user", async () => {
			const { add } = setupAddMocks();

			await logger.addLog({ Category: 'Events' as any, Action: 'Create Event', Description: 'desc', DeepInfo: {} }, fakeReq(undefined));

			expect(add.mock.calls[0][0].DeepInfo).toEqual({ CreatedBy: 'Unknown' });
		});

		it('leaves DeepInfo undefined (no CreatedBy attached) when the log has no DeepInfo, even with a user on the request', async () => {
			const { add } = setupAddMocks();

			await logger.addLog({ Category: 'Events' as any, Action: 'Create Event', Description: 'desc' }, fakeReq({ name: 'Jane Doe' }));

			expect(add.mock.calls[0][0].DeepInfo).toBeUndefined();
		});

		it('logs to console.error and throws when writing to Firestore fails', async () => {
			mockedCollection.mockImplementation((name: string) => {
				if (name === 'Logs') return { add: jest.fn().mockRejectedValue(new Error('Firestore down')) };
				if (name === 'LogsCount') return { doc: jest.fn().mockReturnValue({ set: jest.fn().mockResolvedValue(undefined) }) };
				throw new Error(`Unexpected collection: ${name}`);
			});

			await expect(logger.addLog({ Category: 'General' as any, Action: 'Fail', Description: 'desc' })).rejects.toThrow('Failed to add log entry');
			expect(console.error).toHaveBeenCalledWith('Error adding log entry:', expect.any(Error));
		});
	});

	describe('updateLogCount', () => {
		it('merges an incremented Count field into the LogsCount/LogsCount doc', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			const doc = jest.fn().mockReturnValue({ set });
			mockedCollection.mockReturnValue({ doc });

			await logger.updateLogCount(5);

			expect(mockedCollection).toHaveBeenCalledWith('LogsCount');
			expect(doc).toHaveBeenCalledWith('LogsCount');
			expect(mockedIncrement).toHaveBeenCalledWith(5);
			expect(set).toHaveBeenCalledWith({ Count: { __isIncrement: true, amount: 5 } }, { merge: true });
		});

		it('defaults the increment to 1 when called with no argument', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			mockedCollection.mockReturnValue({ doc: jest.fn().mockReturnValue({ set }) });

			await logger.updateLogCount();

			expect(mockedIncrement).toHaveBeenCalledWith(1);
		});
	});

	describe('deleteLog', () => {
		it('deletes the log document and decrements the log count in parallel', async () => {
			const del = jest.fn().mockResolvedValue(undefined);
			const set = jest.fn().mockResolvedValue(undefined);
			mockedCollection.mockImplementation((name: string) => {
				if (name === 'Logs') return { doc: jest.fn().mockReturnValue({ delete: del }) };
				if (name === 'LogsCount') return { doc: jest.fn().mockReturnValue({ set }) };
				throw new Error(`Unexpected collection: ${name}`);
			});

			await logger.deleteLog('log-1');

			expect(del).toHaveBeenCalledTimes(1);
			expect(mockedIncrement).toHaveBeenCalledWith(-1);
		});
	});

	describe('getAllLogs', () => {
		it('paginates by (page - 1) * size, fetches the total count in parallel, and maps docs to {ID, ...data}', async () => {
			const docs = [
				{ id: 'log-2', data: () => ({ Action: 'Second' }) },
				{ id: 'log-1', data: () => ({ Action: 'First' }) },
			];
			const countGet = jest.fn().mockResolvedValue({ data: () => ({ count: 42 }) });
			const count = jest.fn().mockReturnValue({ get: countGet });
			const offsetGet = jest.fn().mockResolvedValue({ docs });
			const offset = jest.fn().mockReturnValue({ get: offsetGet });
			const limit = jest.fn().mockReturnValue({ offset });
			const logsRef = { limit, count };
			const orderBy = jest.fn().mockReturnValue(logsRef);
			mockedCollection.mockReturnValue({ orderBy });

			const result = await logger.getAllLogs(3, 10);

			expect(mockedCollection).toHaveBeenCalledWith('Logs');
			expect(orderBy).toHaveBeenCalledWith('CreatedAt', 'desc');
			expect(limit).toHaveBeenCalledWith(10);
			expect(offset).toHaveBeenCalledWith(20); // (page 3 - 1) * size 10
			expect(result).toEqual({
				logs: [
					{ ID: 'log-2', Action: 'Second' },
					{ ID: 'log-1', Action: 'First' },
				],
				totalCount: 42,
			});
		});

		it('returns an empty logs array and 0 totalCount when there is nothing stored', async () => {
			const countGet = jest.fn().mockResolvedValue({ data: () => ({ count: 0 }) });
			const offsetGet = jest.fn().mockResolvedValue({ docs: [] });
			const logsRef = {
				limit: jest.fn().mockReturnValue({ offset: jest.fn().mockReturnValue({ get: offsetGet }) }),
				count: jest.fn().mockReturnValue({ get: countGet }),
			};
			mockedCollection.mockReturnValue({ orderBy: jest.fn().mockReturnValue(logsRef) });

			const result = await logger.getAllLogs(1, 50);

			expect(result).toEqual({ logs: [], totalCount: 0 });
		});
	});
});
