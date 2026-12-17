import { z } from 'zod';
import { EventRequestSpaces, EventRequestTypes, EventTypes } from '../types/events.type.js';

export const eventSchema = z.object({
	Name: z.string().min(2).max(100),
	Type: z.enum(EventTypes),
	ID: z.string(),
	Date: z.string(),
	MaxPlaces: z.number().int().nonnegative(),
	AvailablePlaces: z.number().int().nonnegative(),
	Price: z.number().nonnegative().optional(),
	Options: z.record(z.any(), z.any()).optional(),
	StartDate: z.string().optional(),
	EndDate: z.string().optional(),
});

export const eventNameSchema = z.object({
	name: z.string().min(2).max(100),
});

export const eventRequestSchema = z.object({
	Name: z.string().min(2).max(100),
	Type: z.enum(EventRequestTypes),
	Space: z.enum(EventRequestSpaces),
	Date: z.string(),
	Message: z.string().optional(),
	Applicant: z.object({
		Name: z.string().min(2).max(100),
		Email: z.string(),
		Phone: z.string(),
	}),
	EstimatedParticipants: z.number().int().nonnegative().optional(),
});
