import { Timestamp } from 'firebase-admin/firestore';

export enum LogCategory {
	General = 'General',
	Events = 'Events',
	Participants = 'Participants',
	Website = 'Website',
	Volunteers = 'Volunteers',
	Email = 'Email',
	Forms = 'Forms',
	Menu = 'Menu',
	Orders = 'Orders',
}

export interface LogEntry {
	ID: string;
	Category: LogCategory | 'General' | 'Events' | 'Participants' | 'Website' | 'Volunteers' | 'Email' | 'Forms' | 'Menu' | 'Orders';
	Action: string;
	Description: string;
	DeepInfo?: Record<string, any>;
	CreatedAt: Timestamp;
	ExpiryDate: Timestamp;
}

export interface NewLogEntry {
	Category: LogCategory | 'General' | 'Events' | 'Participants' | 'Website' | 'Volunteers' | 'Email' | 'Forms' | 'Menu' | 'Orders';
	Action: string;
	Description: string;
	DeepInfo?: Record<string, any>;
}
