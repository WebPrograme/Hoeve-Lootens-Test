import { db } from '../configs/firebase.js';
import type { Event } from '../types/events.type.js';

// Get all events
const getEvents = async () => {
	const events = await db.ref('Events').get();
	return events.val() || [];
};

// Get event by name
const getEvent = async (eventName: string) => {
	const event = await db.ref(`Events/${eventName}`).get();
	return event.val() || null;
};

// Create a new event
const createEvent = async (eventData: Event) => {
	await db.ref(`Events/${eventData.Name}`).set(eventData);
	return eventData;
};

// Update an event
const updateEvent = async (eventName: string, eventData: Event) => {
	await db.ref(`Events/${eventName}`).update(eventData);
	return eventData;
};

// Remove an event
const removeEvent = async (eventName: string) => {
	await db.ref(`Events/${eventName}`).remove();
	return { message: `Event ${eventName} removed successfully` };
};

// Update available places for an event
const updateAvailablePlaces = async (eventName: string, newAvailablePlaces: number) => {
	await db.ref(`Events/${eventName}/AvailablePlaces`).set(newAvailablePlaces);
	return { message: `Available places for event ${eventName} updated successfully` };
};

export default { getEvents, getEvent, createEvent, updateEvent, removeEvent, updateAvailablePlaces };
