import repo from '../repositories/logs.repository.js';

// Get all logs
const getLogs = async (offset: number, count: number) => {
	const logs = await repo.getLogs(offset, count);
	return logs;
};

// Get log count
const getLogCount = async () => {
	const count = await repo.getLogCount();
	return count;
};

// Delete log by id
const deleteLog = async (id: string) => {
	const deletedLog = await repo.deleteLog(id);
	return deletedLog;
};

export default { getLogs, getLogCount, deleteLog };
