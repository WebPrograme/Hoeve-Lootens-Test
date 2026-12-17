import { firestore } from '../configs/firebase.js';

// Get all logs from the database
const getLogs = async (offset: number, count: number) => {
	const logsRef = firestore.collection('Logs');
	const snapshot = await logsRef.orderBy('CreatedAt', 'desc').offset(offset).limit(count).get();

	const logs: any[] = [];
	snapshot.forEach((doc) => {
		logs.push({ id: doc.id, ...doc.data() });
	});

	return logs;
};

// Get log count from the database
const getLogCount = async () => {
	const logsRef = firestore.collection('LogsCount');
	const snapshot = await logsRef.get();

	if (snapshot.empty) {
		return 0; // No logs found
	}

	const countDoc = snapshot.docs[0] as FirebaseFirestore.DocumentSnapshot;
	return (countDoc.data() as { Count: number }).Count || 0; // Return the count or 0 if not found
};

// Delete a log by id from the database
const deleteLog = async (id: string) => {
	const logRef = firestore.collection('Logs').doc(id);
	const doc = await logRef.get();

	if (!doc.exists) {
		return null; // Log not found
	}

	await logRef.delete();
	return { id, ...doc.data() }; // Return the deleted log data
};

export default { getLogs, deleteLog, getLogCount };
