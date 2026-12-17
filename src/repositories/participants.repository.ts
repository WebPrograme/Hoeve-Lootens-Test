import { db } from '../configs/firebase.js';
import type { Event } from '../types/events.type.js';
import type { Participant } from '../types/participant.type.js';

// Get participants by event name
const getParticipantsByEvent = async (eventName: string) => {
	const participants = await db.ref(`Events/${eventName}/Participants`).get();
	return participants.val() || [];
};

// Get all participants
const getParticipants = async () => {
	const participants = await db.ref('Events').get();
	return participants.val() || [];
};

// Get participant by user code
const getParticipantByUserCode = async (eventName: string, userCode: string) => {
	const participant = await db.ref(`Events/${eventName}/Participants/${userCode}`).get();
	return participant.val() || null;
};

// Add a new participant
const addParticipant = async (participantData: Participant) => {
	await db.ref(`Events/${participantData.Event}/Participants/${participantData.UserCode}`).set(participantData);
	return participantData;
};

// Remove a participant by user code
const removeParticipant = async (eventName: string, userCode: string) => {
	await db.ref(`Events/${eventName}/Participants/${userCode}`).remove();
};

// Add payment to a participant
const addPayment = async (eventName: string, userCode: string, paymentDate: string, paymentMethod: string) => {
	await db.ref(`Events/${eventName}/Participants/${userCode}`).update({ PayDate: paymentDate, PayMethod: paymentMethod });
};

// Add QR code to a participant
const addQrCode = async (eventName: string, userCode: string, qrCode: string) => {
	await db.ref(`Events/${eventName}/Participants/${userCode}/QR`).set(qrCode);
};

// Update scanned quantity for a participant
const updateScannedQuantity = async (eventName: string, userCode: string, addScans: number) => {
	await db.ref(`Events/${eventName}/Participants/${userCode}/ScannedQuantity`).transaction((currentValue) => {
		if (currentValue === null) {
			return addScans;
		}
		return currentValue + addScans;
	});
};

export default { getParticipantsByEvent, getParticipants, addParticipant, getParticipantByUserCode, removeParticipant, addPayment, addQrCode, updateScannedQuantity };
