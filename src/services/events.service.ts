import repo from '../repositories/events.repository.js';
import participantRepo from '../repositories/participants.repository.js';
import type { Event } from '../types/events.type.js';

// Get all events
const getEvents = async () => {
	const events: Record<string, Event> = await repo.getEvents();

	return Object.values(events).map((event: Event) => {
		const { Participants, ...eventWithoutParticipants } = event;
		return eventWithoutParticipants;
	});
};

// Get event by name
const getEvent = async (eventName: string) => {
	const event = await repo.getEvent(eventName);
	return event;
};

// Create a new event
const createEvent = async (eventData: any) => {
	const newEvent = await repo.createEvent(eventData);
	return newEvent;
};

// Update an event
const updateEvent = async (eventName: string, eventData: any) => {
	const participants = await participantRepo.getParticipantsByEvent(eventName);
	eventData.Participants = participants;

	await repo.updateEvent(eventName, eventData);

	return eventData;
};

// Remove an event
const removeEvent = async (eventName: string) => {
	await repo.removeEvent(eventName);
};

// Update available places for an event
const updateAvailablePlaces = async (eventName: string, quantityChange: number) => {
	const event = await repo.getEvent(eventName);

	if (!event) {
		throw new Error(`Event with name ${eventName} not found`);
	}

	const newAvailablePlaces = (event.AvailablePlaces || 0) + quantityChange;
	if (newAvailablePlaces < 0) {
		throw new Error(`Not enough available places for event ${eventName}`);
	}

	await repo.updateAvailablePlaces(eventName, newAvailablePlaces);
	return newAvailablePlaces;
};

export default { getEvents, getEvent, createEvent, updateEvent, removeEvent, updateAvailablePlaces };
