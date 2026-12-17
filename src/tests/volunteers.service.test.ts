// src/tests/volunteers.service.test.ts
//
// Unlike the controller-level tests (volunteers.test.ts), this file does NOT mock
// volunteersService. `getOverlappingShifts` is a pure function (it never touches the
// repository/Firebase), so we can exercise the *real* overlap-detection algorithm
// directly and verify its actual math, not just that the controller calls it.

import volunteersService from '../services/volunteers.service.js';
import volunteersRepo from '../repositories/volunteers.repository.js';
import type { Shift, Volunteer } from '../types/volunteers.type.js';
import { server } from '../index.js';

// checkVolunteerExists calls the repository directly, so only that layer is mocked here —
// getOverlappingShifts itself never touches the repository and runs unmocked above.
jest.mock('../repositories/volunteers.repository.js');
const mockedRepo = volunteersRepo as jest.Mocked<typeof volunteersRepo>;

const shift = (timespan: string, overrides: Partial<Shift> = {}): Shift => ({
	MaxVolunteers: 5,
	Timespan: timespan,
	Volunteers: {},
	...overrides,
});

const asRecord = (...shifts: Shift[]): Record<string, Shift> => {
	const record: Record<string, Shift> = {};
	shifts.forEach((s, i) => {
		record[`shift_${i}`] = s;
	});
	return record;
};

describe('volunteersService.getOverlappingShifts', () => {
	describe('single-set mode (checking a batch of new shifts against each other)', () => {
		it('returns nothing when shifts do not overlap at all', async () => {
			const shifts = asRecord(shift('08:00 - 10:00'), shift('10:00 - 12:00'), shift('14:00 - 16:00'));

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toEqual([]);
		});

		it('treats back-to-back shifts (end === start) as NOT overlapping', async () => {
			const shifts = asRecord(shift('08:00 - 10:00'), shift('10:00 - 12:00'));

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toEqual([]);
		});

		it('flags two shifts that partially overlap', async () => {
			const a = shift('08:00 - 11:00');
			const b = shift('10:00 - 12:00');
			const shifts = asRecord(a, b);

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toHaveLength(2);
			expect(result.map((s) => s.Timespan).sort()).toEqual(['08:00 - 11:00', '10:00 - 12:00']);
		});

		it('flags a shift that is fully contained within another', async () => {
			const outer = shift('08:00 - 18:00');
			const inner = shift('10:00 - 12:00');
			const shifts = asRecord(outer, inner);

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result.map((s) => s.Timespan).sort()).toEqual(['08:00 - 18:00', '10:00 - 12:00']);
		});

		it('flags identical timespans as overlapping, but dedupes by Timespan string (only reported once)', async () => {
			// Note: overlap results are deduped by the `Timespan` string, not by shift identity.
			// Two distinct shift objects with the same timespan only produce one entry in the result.
			const a = shift('08:00 - 10:00');
			const b = shift('08:00 - 10:00');
			const shifts = asRecord(a, b);

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toHaveLength(1);
			expect(result[0]?.Timespan).toBe('08:00 - 10:00');
		});

		it('does not duplicate a shift that overlaps with more than one other shift', async () => {
			// "middle" overlaps with both "early" and "late", but should only be reported once
			const early = shift('08:00 - 10:00');
			const middle = shift('09:00 - 13:00');
			const late = shift('12:00 - 14:00');
			const shifts = asRecord(early, middle, late);

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toHaveLength(3);
			const timespans = result.map((s) => s.Timespan);
			expect(new Set(timespans).size).toBe(timespans.length); // no duplicates
			expect(timespans.sort()).toEqual(['08:00 - 10:00', '09:00 - 13:00', '12:00 - 14:00']);
		});

		it('ignores a shift with a malformed timespan instead of throwing', async () => {
			const valid = shift('08:00 - 10:00');
			const malformed = shift('not-a-timespan');
			const shifts = asRecord(valid, malformed);

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toEqual([]);
		});

		it('returns nothing for a single shift (nothing to compare against)', async () => {
			const shifts = asRecord(shift('08:00 - 10:00'));

			const result = await volunteersService.getOverlappingShifts(shifts);

			expect(result).toEqual([]);
		});

		it('returns nothing for an empty set of shifts', async () => {
			const result = await volunteersService.getOverlappingShifts({});

			expect(result).toEqual([]);
		});
	});

	describe('cross-set mode (checking new shifts against a volunteer’s existing shifts)', () => {
		it('flags a new shift that overlaps with an existing shift', async () => {
			const newShift = asRecord(shift('09:00 - 11:00'));
			const existingShift = asRecord(shift('10:00 - 12:00'));

			const result = await volunteersService.getOverlappingShifts(newShift, existingShift);

			expect(result.map((s) => s.Timespan)).toEqual(['09:00 - 11:00']);
		});

		it('does not flag a new shift that does not overlap with existing shifts', async () => {
			const newShift = asRecord(shift('14:00 - 16:00'));
			const existingShift = asRecord(shift('10:00 - 12:00'));

			const result = await volunteersService.getOverlappingShifts(newShift, existingShift);

			expect(result).toEqual([]);
		});

		it('treats back-to-back cross-set shifts as NOT overlapping', async () => {
			const newShift = asRecord(shift('12:00 - 14:00'));
			const existingShift = asRecord(shift('10:00 - 12:00'));

			const result = await volunteersService.getOverlappingShifts(newShift, existingShift);

			expect(result).toEqual([]);
		});

		it('only reports the new shift once even if it overlaps multiple existing shifts', async () => {
			const newShift = asRecord(shift('09:00 - 17:00'));
			const existingShifts = asRecord(shift('10:00 - 11:00'), shift('12:00 - 13:00'), shift('15:00 - 16:00'));

			const result = await volunteersService.getOverlappingShifts(newShift, existingShifts);

			expect(result).toHaveLength(1);
			expect(result[0]?.Timespan).toBe('09:00 - 17:00');
		});

		it('checks multiple new shifts independently against the existing set', async () => {
			const newShifts = asRecord(shift('08:00 - 09:00'), shift('11:00 - 13:00'));
			const existingShifts = asRecord(shift('12:00 - 14:00'));

			const result = await volunteersService.getOverlappingShifts(newShifts, existingShifts);

			expect(result.map((s) => s.Timespan)).toEqual(['11:00 - 13:00']);
		});

		it('ignores malformed existing timespans rather than throwing', async () => {
			const newShift = asRecord(shift('09:00 - 11:00'));
			const existingShifts = asRecord(shift('garbage'));

			const result = await volunteersService.getOverlappingShifts(newShift, existingShifts);

			expect(result).toEqual([]);
		});

		it('returns nothing when the existing-shifts set is empty (falls back to single-set behavior with only one shift)', async () => {
			const newShift = asRecord(shift('09:00 - 11:00'));

			const result = await volunteersService.getOverlappingShifts(newShift, {});

			expect(result).toEqual([]);
		});
	});
});

describe('volunteersService.checkVolunteerExists', () => {
	const volunteer: Volunteer = {
		FirstName: 'Jane',
		LastName: 'Doe',
		Email: 'jane@example.com',
		Address: 'Main street 1',
		Phone: '0470000000',
	};

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('returns true when the volunteer is present in the given shift', async () => {
		mockedRepo.getShiftsByDayAndTask.mockResolvedValue({
			morning: shift('08:00 - 10:00', { Volunteers: { 'Jane Doe': volunteer } }),
		});

		const result = await volunteersService.checkVolunteerExists('Saturday', 'BBQ', '08:00 - 10:00', volunteer);

		expect(result).toBe(true);
	});

	it('returns false when the volunteer is not present in the given shift', async () => {
		mockedRepo.getShiftsByDayAndTask.mockResolvedValue({
			morning: shift('08:00 - 10:00', { Volunteers: {} }),
		});

		const result = await volunteersService.checkVolunteerExists('Saturday', 'BBQ', '08:00 - 10:00', volunteer);

		expect(result).toBe(false);
	});

	it('returns false when the shift itself does not exist for that day/task', async () => {
		mockedRepo.getShiftsByDayAndTask.mockResolvedValue({});

		const result = await volunteersService.checkVolunteerExists('Saturday', 'BBQ', '08:00 - 10:00', volunteer);

		expect(result).toBe(false);
	});
});

afterAll(() => {
	server.close();
});
