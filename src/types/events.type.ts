import type { Participant } from './participant.type.js';

export enum EventTypes {
	QR = 'QR',
	Quiz = 'Quiz',
	Food = 'Food',
}

export interface Event {
	Name: string;
	ID: string;
	Date: Date;
	AvailablePlaces: number;
	MaxPlaces: number;
	StartDate?: Date | string;
	EndDate?: Date | string;
	Price: number;
	Type: EventTypes;
	Participants: Record<Participant['UserCode'], Participant>;
	Options: Record<string, any>;
}

export interface EventRequest {
	Name: string;
	Type: EventRequestTypes;
	Space: EventRequestSpaces;
	Date: Date;
	Message?: string;
	Applicant: {
		Name: string;
		Email: string;
		Phone?: string;
	};
	EstimatedParticipants?: number;
}

export enum EventRequestTypes {
	'Privé' = 'Privé',
	'Publiek' = 'Publiek',
}

export enum EventRequestSpaces {
	'Boomgaard & Horecablok' = 'Boomgaard & Horecablok',
	'Woonhuis / vergaderzaal' = 'Woonhuis / vergaderzaal',
	'Polyvalente ruimtes' = 'Polyvalente ruimtes',
}
