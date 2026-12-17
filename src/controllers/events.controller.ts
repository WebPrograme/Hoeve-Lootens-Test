import { Router, type Request, type Response } from 'express';
import eventsService from '../services/events.service.js';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../errors.js';
import type { Event, EventRequest } from '../types/events.type.js';
import logger from '../helpers/logger.helper.js';
import { sendAdminNotificationEmail, sendApplicantConfirmationEmail } from '../emails/events.email.js';

// Get all events
export const getEvents = async (req: Request, res: Response) => {
	const events = await eventsService.getEvents();

	if (!events) {
		throw new NotFoundError('No events found');
	}

	res.status(200).json(events);
};

// Create a new event
export const createEvent = async (req: Request, res: Response) => {
	const eventData: Event = req.body;

	const newEvent = await eventsService.createEvent(eventData);
	if (!newEvent) {
		throw new AppError(500, 'Failed to create event');
	}

	// Log the creation of the new event
	logger.addLog(
		{
			Category: 'Events',
			Action: 'Create Event',
			Description: `Created a new event with Name: ${newEvent.Name}`,
			DeepInfo: { newEvent },
		},
		req,
	);

	res.status(201).json(newEvent);
};

// Remove an event
export const removeEvent = async (req: Request, res: Response) => {
	const eventName: string = req.params.name as string;

	const event = await eventsService.getEvent(eventName);
	if (!event) {
		throw new NotFoundError(`Event with name ${eventName} not found`);
	}

	await eventsService.removeEvent(eventName);

	// Log the removal of the event
	logger.addLog(
		{
			Category: 'Events',
			Action: 'Remove Event',
			Description: `Removed event with Name: ${eventName}`,
			DeepInfo: { event },
		},
		req,
	);

	res.status(200).json({ message: `Event ${eventName} removed successfully` });
};

// Start an event
export const startEvent = async (req: Request, res: Response) => {
	const eventName: string = req.params.name as string;
	const event: Event = await eventsService.getEvent(eventName);
	if (!event) {
		throw new NotFoundError(`Event with name ${eventName} not found`);
	}

	const startDate = new Date(new Date().setHours(2, 0, 0, 0)).toISOString().split('T')[0] as string;
	event.StartDate = startDate;

	if (event.EndDate && new Date(event.EndDate) < new Date()) {
		event.EndDate = '';
	}
	await eventsService.updateEvent(eventName, event);

	// Log the start of the event
	logger.addLog(
		{
			Category: 'Events',
			Action: 'Start Event',
			Description: `Started event with Name: ${eventName}`,
			DeepInfo: { event },
		},
		req,
	);

	res.status(200).json({ message: `Event ${eventName} started successfully`, StartDate: event.StartDate });
};

// End an event
export const endEvent = async (req: Request, res: Response) => {
	const eventName: string = req.params.name as string;
	const event: Event = await eventsService.getEvent(eventName);
	if (!event) {
		throw new NotFoundError(`Event with name ${eventName} not found`);
	}

	const endDate = new Date(new Date().setHours(2, 0, 0, 0)).toISOString().split('T')[0] as string;
	event.EndDate = endDate;

	if (event.StartDate && new Date(event.StartDate) > new Date()) {
		event.StartDate = '';
	}

	await eventsService.updateEvent(eventName, event);

	// Log the end of the event
	logger.addLog(
		{
			Category: 'Events',
			Action: 'End Event',
			Description: `Ended event with Name: ${eventName}`,
			DeepInfo: { event },
		},
		req,
	);

	res.status(200).json({ message: `Event ${eventName} ended successfully`, EndDate: event.EndDate });
};

// Request an event
export const requestEvent = async (req: Request, res: Response) => {
	const eventRequestData = req.body as EventRequest;

	// Send email to the admin with the event request details
	await sendAdminNotificationEmail(eventRequestData);
	// Send confirmation email to the applicant
	await sendApplicantConfirmationEmail(eventRequestData);

	logger.addLog(
		{
			Category: 'Events',
			Action: 'Request Event',
			Description: `Event request submitted for event: ${eventRequestData.Name}`,
			DeepInfo: { eventRequestData },
		},
		req,
	);

	res.status(201).json({ message: 'Event request submitted successfully', eventRequestData });
};
