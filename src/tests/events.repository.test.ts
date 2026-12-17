// src/tests/events.repository.test.ts
//
// Repository-level tests: these mock `../configs/firebase.js` directly (instead of the
// service layer) so we exercise the actual Firebase Realtime Database paths and
// fallback values used by the repository, which are otherwise never touched by the
// controller/service-level tests (those mock the repository itself).

import repo from '../repositories/events.repository.js';
import { db } from '../configs/firebase.js';
import { EventTypes, type Event } from '../types/events.type.js';

jest.mock('../configs/firebase.js', () => ({
	db: { ref: jest.fn() },
}));

const mockedRef = db.ref as jest.Mock;

const event: Event = {
	Name: 'Summer Party',
	ID: 'event-1',
	Date: new Date('2026-08-01'),
	AvailablePlaces: 100,
	MaxPlaces: 100,
	Price: 10,
	Type: EventTypes.QR,
	Participants: {},
	Options: {},
};

describe('events.repository', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	describe('getEvents', () => {
		it('returns the raw value at the Events ref when data exists', async () => {
			const get = jest.fn().mockResolvedValue({ val: () => ({ 'event-1': event }) });
			mockedRef.mockReturnValue({ get });

			const result = await repo.getEvents();

			expect(mockedRef).toHaveBeenCalledWith('Events');
			expect(result).toEqual({ 'event-1': event });
		});

		it('returns [] when no events exist', async () => {
			mockedRef.mockReturnValue({ get: jest.fn().mockResolvedValue({ val: () => null }) });

			const result = await repo.getEvents();

			expect(result).toEqual([]);
		});
	});

	describe('getEvent', () => {
		it('returns the event at Events/{name} when it exists', async () => {
			const get = jest.fn().mockResolvedValue({ val: () => event });
			mockedRef.mockReturnValue({ get });

			const result = await repo.getEvent('Summer Party');

			expect(mockedRef).toHaveBeenCalledWith('Events/Summer Party');
			expect(result).toEqual(event);
		});

		it('returns null when the event does not exist', async () => {
			mockedRef.mockReturnValue({ get: jest.fn().mockResolvedValue({ val: () => null }) });

			const result = await repo.getEvent('Missing Event');

			expect(result).toBeNull();
		});
	});

	describe('createEvent', () => {
		it('writes the event to Events/{Name} and returns it', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ set });

			const result = await repo.createEvent(event);

			expect(mockedRef).toHaveBeenCalledWith('Events/Summer Party');
			expect(set).toHaveBeenCalledWith(event);
			expect(result).toBe(event);
		});
	});

	describe('updateEvent', () => {
		it('updates the event at Events/{name} and returns the data passed in', async () => {
			const update = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ update });

			const result = await repo.updateEvent('Summer Party', event);

			expect(mockedRef).toHaveBeenCalledWith('Events/Summer Party');
			expect(update).toHaveBeenCalledWith(event);
			expect(result).toBe(event);
		});
	});

	describe('removeEvent', () => {
		it('removes the event and returns a confirmation message', async () => {
			const remove = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ remove });

			const result = await repo.removeEvent('Summer Party');

			expect(mockedRef).toHaveBeenCalledWith('Events/Summer Party');
			expect(remove).toHaveBeenCalledTimes(1);
			expect(result).toEqual({ message: 'Event Summer Party removed successfully' });
		});
	});

	describe('updateAvailablePlaces', () => {
		it('sets AvailablePlaces at the correct path and returns a confirmation message', async () => {
			const set = jest.fn().mockResolvedValue(undefined);
			mockedRef.mockReturnValue({ set });

			const result = await repo.updateAvailablePlaces('Summer Party', 42);

			expect(mockedRef).toHaveBeenCalledWith('Events/Summer Party/AvailablePlaces');
			expect(set).toHaveBeenCalledWith(42);
			expect(result).toEqual({ message: 'Available places for event Summer Party updated successfully' });
		});
	});
});
