// src/tests/logs.repository.test.ts

import repo from '../repositories/logs.repository.js';
import { firestore } from '../configs/firebase.js';

jest.mock('../configs/firebase.js', () => ({
	firestore: { collection: jest.fn() },
}));

const mockedCollection = firestore.collection as jest.Mock;

describe('logs.repository', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	describe('getLogs', () => {
		it('queries Logs ordered by CreatedAt desc, applying offset/limit, and maps docs to {id, ...data}', async () => {
			const docs = [
				{ id: 'log-2', data: () => ({ Action: 'Second' }) },
				{ id: 'log-1', data: () => ({ Action: 'First' }) },
			];
			const snapshot = { forEach: (cb: (doc: any) => void) => docs.forEach(cb) };

			const limit = jest.fn().mockReturnValue({ get: jest.fn().mockResolvedValue(snapshot) });
			const offset = jest.fn().mockReturnValue({ limit });
			const orderBy = jest.fn().mockReturnValue({ offset });
			mockedCollection.mockReturnValue({ orderBy });

			const result = await repo.getLogs(0, 2);

			expect(mockedCollection).toHaveBeenCalledWith('Logs');
			expect(orderBy).toHaveBeenCalledWith('CreatedAt', 'desc');
			expect(offset).toHaveBeenCalledWith(0);
			expect(limit).toHaveBeenCalledWith(2);
			expect(result).toEqual([
				{ id: 'log-2', Action: 'Second' },
				{ id: 'log-1', Action: 'First' },
			]);
		});

		it('returns an empty array when there are no logs', async () => {
			const snapshot = { forEach: (_cb: (doc: any) => void) => {} };
			const limit = jest.fn().mockReturnValue({ get: jest.fn().mockResolvedValue(snapshot) });
			const offset = jest.fn().mockReturnValue({ limit });
			mockedCollection.mockReturnValue({ orderBy: jest.fn().mockReturnValue({ offset }) });

			const result = await repo.getLogs(0, 50);

			expect(result).toEqual([]);
		});
	});

	describe('getLogCount', () => {
		it('returns 0 when the LogsCount collection is empty', async () => {
			mockedCollection.mockReturnValue({ get: jest.fn().mockResolvedValue({ empty: true, docs: [] }) });

			const result = await repo.getLogCount();

			expect(mockedCollection).toHaveBeenCalledWith('LogsCount');
			expect(result).toBe(0);
		});

		it('returns the Count field of the first doc', async () => {
			mockedCollection.mockReturnValue({
				get: jest.fn().mockResolvedValue({ empty: false, docs: [{ data: () => ({ Count: 17 }) }] }),
			});

			const result = await repo.getLogCount();

			expect(result).toBe(17);
		});

		it('returns 0 when the doc has no Count field', async () => {
			mockedCollection.mockReturnValue({
				get: jest.fn().mockResolvedValue({ empty: false, docs: [{ data: () => ({}) }] }),
			});

			const result = await repo.getLogCount();

			expect(result).toBe(0);
		});
	});

	describe('deleteLog', () => {
		it('returns null when the log does not exist, without deleting anything', async () => {
			const del = jest.fn();
			const doc = jest.fn().mockReturnValue({ get: jest.fn().mockResolvedValue({ exists: false }), delete: del });
			mockedCollection.mockReturnValue({ doc });

			const result = await repo.deleteLog('missing-id');

			expect(mockedCollection).toHaveBeenCalledWith('Logs');
			expect(doc).toHaveBeenCalledWith('missing-id');
			expect(del).not.toHaveBeenCalled();
			expect(result).toBeNull();
		});

		it('deletes and returns the log data with its id when it exists', async () => {
			const del = jest.fn().mockResolvedValue(undefined);
			const doc = jest.fn().mockReturnValue({
				get: jest.fn().mockResolvedValue({ exists: true, data: () => ({ Action: 'Test' }) }),
				delete: del,
			});
			mockedCollection.mockReturnValue({ doc });

			const result = await repo.deleteLog('log-1');

			expect(del).toHaveBeenCalledTimes(1);
			expect(result).toEqual({ id: 'log-1', Action: 'Test' });
		});
	});
});
