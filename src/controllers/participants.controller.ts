import { Router, type Request, type Response } from 'express';
import participantsService from '../services/participants.service.js';
import eventsService from '../services/events.service.js';
import createQRCode from '../helpers/qrcode.helper.js';
import { sendParticipantEmail } from '../emails/participants.email.js';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError, ConflictError } from '../errors.js';
import type { Participant, PayMethods } from '../types/participant.type.js';
import type { Event } from '../types/events.type.js';
import logger from '../helpers/logger.helper.js';

// Get all participants for all events
export const getParticipants = async (req: Request, res: Response) => {
	const participants = await participantsService.getParticipants();

	if (!participants) {
		throw new NotFoundError('No participants found');
	}

	res.status(200).json(participants);
};

// Get participant by user code
export const getParticipantByUserCode = async (req: Request, res: Response) => {
	const userCode = req.params.UserCode;
	const eventName = req.params.Event;

	if (!userCode || !eventName) {
		throw new ValidationError('UserCode and Event name are required');
	}

	const participants: Participant[] = await participantsService.getParticipantsByEvent(eventName as string);

	const participant = Object.values(participants).find((p: Participant) => p.UserCode === userCode);

	if (!participant) {
		throw new NotFoundError(`Participant with UserCode ${userCode} not found`);
	}
	res.status(200).json(participant);
};

// Get participant by email
export const getParticipantByEmail = async (req: Request, res: Response) => {
	const email = req.params.Email;
	const eventName = req.params.Event;

	if (!email || !eventName) {
		throw new ValidationError('Email and Event name are required');
	}

	const participants: Participant[] = await participantsService.getParticipantsByEvent(eventName as string);
	const participant = Object.values(participants).find((p: Participant) => p.Email === email);

	if (!participant) {
		throw new NotFoundError(`Participant with Email ${email} not found`);
	}
	res.status(200).json(participant);
};

// Add a new participant to an event
export const addParticipant = async (req: Request, res: Response) => {
	const participantData: Participant = req.body;

	const isAlreadyRegistered: Participant[] = await participantsService.getParticipantsByEvent(participantData.Event);
	if (Object.values(isAlreadyRegistered).some((p: Participant) => p.Email === participantData.Email)) {
		throw new ConflictError(`Participant with email ${participantData.Email} is already registered for event ${participantData.Event}`);
	}

	const event: Event = await eventsService.getEvent(participantData.Event);
	if (!event) {
		throw new NotFoundError(`Event with name ${participantData.Event} not found`);
	}

	if (event.AvailablePlaces < participantData.Quantity) {
		throw new ForbiddenError(`Not enough available places for event ${participantData.Event}`);
	}

	// Create QR code for the participant if the event requires it
	if (event.Type === 'QR' && participantData.PayMethod !== 'Niet Betaald' && participantData.PayMethod !== 'Gratis' && participantData.PayMethod !== 'Cash') {
		const qrCode = await createQRCode(participantData.UserCode, participantData.Event, event.ID);
		participantData.QR = qrCode;
	}

	const newParticipant = await participantsService.addParticipant(participantData);
	const userCode = newParticipant.UserCode;
	const eventName = newParticipant.Event;

	if (!newParticipant) {
		throw new ValidationError('Failed to add participant');
	}

	await eventsService.updateAvailablePlaces(eventName, -newParticipant.Quantity);

	// Log the addition of the new participant
	logger.addLog(
		{
			Category: 'Participants',
			Action: 'Add Participant',
			Description: `Added new participant with UserCode: ${userCode}`,
			DeepInfo: { newParticipant },
		},
		req,
	);

	// Send confirmation email to the participant if the payment method is not 'Cash', 'Niet Betaald', or 'Gratis'
	if (newParticipant.PayMethod !== 'Cash' && newParticipant.PayMethod !== 'Niet Betaald' && newParticipant.PayMethod !== 'Gratis') {
		sendParticipantEmail({
			...newParticipant,
			Type: event.Type,
		});
	}

	res.status(201).json({ message: `Participant added successfully with UserCode: ${userCode}`, participant: newParticipant });
};

// Add a free participant to an event
export const addParticipantFree = async (req: Request, res: Response) => {
	const eventName = req.body.Event;
	const amount = req.body.Amount;
	const worth = req.body.Worth;

	// Get the latest free participant for the event to determine the next UserCode
	const lastFreeParticipant = await participantsService.getLatestFreeParticipantByEvent(eventName);
	const lastUserCode = lastFreeParticipant?.UserCode || 'GG0000'; // Default UserCode if no free participant exists
	const nextUserCodeNumber = parseInt(lastUserCode.slice(-4)) + 1;
	const totalQuantity = amount * worth;

	// Check if there are enough available places for the free participants
	const event = await eventsService.getEvent(eventName);
	if (!event) {
		throw new NotFoundError(`Event with name ${eventName} not found`);
	}

	if (event.AvailablePlaces < totalQuantity) {
		throw new ForbiddenError(`Not enough available places for event ${eventName}`);
	}

	const promises = [];
	const qrcodes: Record<string, string> = {};
	for (let i = 1; i <= amount; i++) {
		const userCode = `GG${(nextUserCodeNumber + i - 1).toString().padStart(4, '0')}`;
		const qrCode = await createQRCode(userCode, eventName, event.ID);
		const participant: Participant = {
			FirstName: `Gratis${i}`,
			LastName: `Gratis${i}`,
			Email: `gratis${i}@example.com`,
			Phone: '0000000000',
			Address: `Gratis${i}`,
			UserCode: userCode,
			Event: eventName,
			Amount: 0,
			Quantity: worth,
			CreatedAt: new Date().toISOString().split('T')[0] as string,
			PayMethod: 'Gratis' as PayMethods,
			PayDate: new Date().toISOString().split('T')[0] as string,
			QR: qrCode,
		};
		promises.push(participantsService.addParticipant(participant));
		qrcodes[userCode] = qrCode;
	}

	await Promise.all(promises);
	await eventsService.updateAvailablePlaces(eventName, -totalQuantity);

	// Log the addition of the free participants
	logger.addLog(
		{
			Category: 'Participants',
			Action: 'Add Free Participants',
			Description: `Added ${amount} free participants to event ${eventName}`,
			DeepInfo: { amount, worth, eventName },
		},
		req,
	);

	res.status(201).json(qrcodes);
};

// Remove a participant from an event
export const removeParticipant = async (req: Request, res: Response) => {
	const userCode = req.body.UserCode;
	const eventName = req.body.Event;

	const participant = await participantsService.getParticipantByUserCode(eventName, userCode);
	if (!participant) {
		throw new NotFoundError(`Participant with UserCode ${userCode} not found for event ${eventName}`);
	}
	await participantsService.removeParticipant(eventName, userCode);

	// Log the removal of the participant
	logger.addLog(
		{
			Category: 'Participants',
			Action: 'Remove Participant',
			Description: `Removed participant with UserCode: ${userCode}`,
			DeepInfo: { userCode, eventName },
		},
		req,
	);

	res.status(200).json({ message: `Participant with UserCode ${userCode} removed from event ${eventName}` });
};

// Add payment to a participant
export const addPayment = async (req: Request, res: Response) => {
	const userCode = req.body.UserCode;
	const eventName = req.body.EventName;
	const paymentMethod = req.body.PayMethod;
	const paymentDate = req.body.PayDate;

	const [participant, event] = await Promise.all([participantsService.getParticipantByUserCode(eventName, userCode), eventsService.getEvent(eventName)]);

	if (!participant) {
		throw new NotFoundError(`Participant with UserCode ${userCode} not found for event ${eventName}`);
	}

	await participantsService.addPayment(eventName, userCode, paymentDate, paymentMethod);

	// Create QR code for the participant if the event requires it
	if (event.Type === 'QR' && participant.PayMethod !== 'Niet Betaald' && participant.PayMethod !== 'Gratis' && participant.PayMethod !== 'Cash') {
		const qrCode = await createQRCode(participant.UserCode, participant.Event, event.ID);
		participant.QR = qrCode;
		await participantsService.addQrCode(eventName, userCode, qrCode);
	}

	// Send confirmation email to the participant if the payment method is not 'Cash', 'Niet Betaald', or 'Gratis'
	if (paymentMethod !== 'Cash' && paymentMethod !== 'Niet Betaald' && paymentMethod !== 'Gratis') {
		sendParticipantEmail({
			...participant,
			Type: event.Type,
			PayMethod: paymentMethod,
			PayDate: paymentDate,
		});
	}

	// Log the addition of the payment
	logger.addLog(
		{
			Category: 'Participants',
			Action: 'Add Payment',
			Description: `Added payment for participant with UserCode: ${userCode}`,
			DeepInfo: { userCode, eventName, paymentDate, paymentMethod },
		},
		req,
	);

	res.status(200).json({ message: `Payment added for participant with UserCode ${userCode} in event ${eventName}` });
};

// Send payment reminders to participants who have not paid
export const sendPaymentReminders = async (req: Request, res: Response) => {
	const eventName = req.body.EventName;
	const participants: Participant[] = await participantsService.getParticipantsByEvent(eventName);
	const unpaidParticipants = Object.values(participants).filter((p: Participant) => p.PayMethod === 'Niet Betaald');

	await participantsService.sendPaymentReminders(unpaidParticipants, eventName);

	// Log the sending of payment reminders
	logger.addLog(
		{
			Category: 'Participants',
			Action: 'Send Payment Reminders',
			Description: `Sent payment reminders to unpaid participants for event ${eventName}`,
			DeepInfo: { eventName, amount: unpaidParticipants.length },
		},
		req,
	);

	res.status(200).json({ message: `Payment reminders sent to unpaid participants for event ${eventName}` });
};

// Validate QR code for a participant
export const validateQRCode = async (req: Request, res: Response) => {
	const userCode = req.body.UserCode;
	const eventName = req.body.Event;
	const addScans = req.body.AddScans || 1;

	const participant = await participantsService.getParticipantByUserCode(eventName, userCode);
	if (!participant) {
		throw new NotFoundError(`Participant with UserCode ${userCode} not found for event ${eventName}`);
	}

	// Check if the participant has already scanned the maximum quantity
	if (participant.ScannedQuantity + addScans > participant.Quantity) {
		throw new ForbiddenError(`Participant with UserCode ${userCode} has already scanned the maximum quantity for event ${eventName}`);
	}

	// Update the scanned quantity for the participant
	await participantsService.updateScannedQuantity(eventName, userCode, addScans);

	res.status(200).json({
		message: `QR code validated for participant with UserCode ${userCode} in event ${eventName}`,
		participant: { ...participant, ScannedQuantity: participant.ScannedQuantity + addScans },
	});
};
