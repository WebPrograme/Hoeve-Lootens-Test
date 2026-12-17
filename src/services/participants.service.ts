import repo from '../repositories/participants.repository.js';
import type { Participant } from '../types/participant.type.js';
import { sendPaymentReminderEmail } from '../emails/participants.email.js';

// Get all participants
const getParticipants = async () => {
	const participants = await repo.getParticipants();
	return participants;
};

// Get participants by event name
const getParticipantsByEvent = async (eventName: string) => {
	const participants = await repo.getParticipantsByEvent(eventName);
	return participants;
};

// Get participant by user code
const getParticipantByUserCode = async (eventName: string, userCode: string) => {
	const participant = await repo.getParticipantByUserCode(eventName, userCode);
	return participant || null;
};

// Add a new participant
const addParticipant = async (participantData: Participant) => {
	const newParticipant = await repo.addParticipant(participantData);
	return newParticipant;
};

// Get latest free participant by event name
const getLatestFreeParticipantByEvent = async (eventName: string) => {
	const participants: Participant[] = await repo.getParticipantsByEvent(eventName);
	const freeParticipants = Object.values(participants).filter((p: Participant) => p.PayMethod === 'Gratis');
	const latestFreeParticipant = freeParticipants.reduce((latest: Participant | null, current: Participant) => {
		if (!latest || new Date(current.CreatedAt) > new Date(latest.CreatedAt)) {
			return current;
		}
		return latest;
	}, null);
	return latestFreeParticipant;
};

// Remove a participant by user code
const removeParticipant = async (eventName: string, userCode: string) => {
	await repo.removeParticipant(eventName, userCode);
};

// Add payment to a participant
const addPayment = async (eventName: string, userCode: string, paymentDate: string, paymentMethod: string) => {
	await repo.addPayment(eventName, userCode, paymentDate, paymentMethod);
};

// Send payment reminders to unpaid participants
const sendPaymentReminders = async (unpaidParticipants: Participant[], eventName: string) => {
	for (const participant of unpaidParticipants) {
		await sendPaymentReminderEmail(participant);
	}
};

// Add QR code to a participant
const addQrCode = async (eventName: string, userCode: string, qrCode: string) => {
	await repo.addQrCode(eventName, userCode, qrCode);
};

// Update scanned quantity for a participant
const updateScannedQuantity = async (eventName: string, userCode: string, addScans: number) => {
	await repo.updateScannedQuantity(eventName, userCode, addScans);
};

export default {
	getParticipants,
	getParticipantsByEvent,
	getParticipantByUserCode,
	addParticipant,
	getLatestFreeParticipantByEvent,
	removeParticipant,
	addPayment,
	sendPaymentReminders,
	addQrCode,
	updateScannedQuantity,
};
