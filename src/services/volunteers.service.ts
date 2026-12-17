import repo from '../repositories/volunteers.repository.js';
import type { FormatShiftsOfVolunteer, Shift, Volunteer } from '../types/volunteers.type.js';

// Get all volunteers
const getVolunteers = async () => {
	const volunteers = await repo.getVolunteers();
	return volunteers;
};

// Get shifts for a specific volunteer
const getShiftsOfVolunteer = async (volunteer: Volunteer) => {
	const shifts: Record<string, Shift> = {};
	const allVolunteers = await repo.getVolunteers();

	for (const day in allVolunteers) {
		for (const task in allVolunteers[day].Tasks) {
			for (const shift in allVolunteers[day].Tasks[task]) {
				const shiftData = allVolunteers[day].Tasks[task][shift];
				if (shiftData.Volunteers && Object.values(shiftData.Volunteers as Record<string, Volunteer>).some((v: Volunteer) => v.Email === volunteer.Email)) {
					shifts[`${day}_${task}_${shift}`] = shiftData;
				}
			}
		}
	}
	return shifts;
};

const formatShiftsOfVolunteer = (shifts: Record<string, Shift>) => {
	const formattedShifts: FormatShiftsOfVolunteer[] = [];

	for (const shift of Object.keys(shifts)) {
		const [day, task, shiftTimespan] = shift.split('_') as [string, string, string];
		const formattedDate = new Date(day).toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit', year: 'numeric' });
		formattedShifts.push({
			Date: formattedDate,
			Task: task,
			StartTime: (shiftTimespan.split('-')[0] as string).trim(),
			EndTime: (shiftTimespan.split('-')[1] as string).trim(),
		});
	}
	return formattedShifts;
};

// Get shifts formatted for a specific volunteer
const getFormattedShiftsOfVolunteer = async (volunteer: Volunteer) => {
	const shifts = await getShiftsOfVolunteer(volunteer);
	return formatShiftsOfVolunteer(shifts);
};

// Get all shifts by day and task
const getShiftsByDayAndTask = async (dayName: string, taskName: string) => {
	const shifts: Record<string, Shift> = await repo.getShiftsByDayAndTask(dayName, taskName);
	return shifts;
};

// Edit day times
const editDayTimes = async (day: string, startDate: string | undefined, endDate: string | undefined) => {
	const result = await repo.editDayTimes(day, startDate, endDate);
	return result;
};

// Remove a task
const removeTask = async (day: string, task: string) => {
	const result = await repo.removeTask(day, task);
	return result;
};

// Add a shift
const addShift = async (day: string, task: string, shift: Shift) => {
	const result = await repo.addShift(day, task, shift);
	return result;
};

// Add Volunteer
const addVolunteer = async (path: string, data: Volunteer) => {
	const result = await repo.addVolunteer(path, data);
	return result;
};

// Remove Volunteer
const removeVolunteer = async (path: string, volunteer: Volunteer) => {
	const result = await repo.removeVolunteer(path, volunteer);
	return result;
};

// Get overlapping shifts
const getOverlappingShifts = async (shifts: Record<string, Shift>, existingShifts: Record<string, Shift> = {}) => {
	const allShifts: Shift[] = Object.values(shifts);
	const otherShifts: Shift[] = Object.values(existingShifts);
	const overlappingShifts: Shift[] = [];
	const overlappingTimespans = new Set<string>();

	const parseTimespan = (timespan: string) => {
		const [start, end] = timespan.split(' - ');
		const startMs = new Date(`1970-01-01T${start}:00Z`).getTime();
		let endMs = new Date(`1970-01-01T${end}:00Z`).getTime();

		// A shift that "ends" before it "starts" (e.g. 23:00 - 01:00) rolls over past midnight.
		if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
			endMs += 24 * 60 * 60 * 1000;
		}

		return { start: startMs, end: endMs };
	};

	const isValidTimespan = (timespan: { start: number; end: number }) => {
		return Number.isFinite(timespan.start) && Number.isFinite(timespan.end) && timespan.start < timespan.end;
	};

	const hasOverlap = (a: { start: number; end: number }, b: { start: number; end: number }) => {
		return a.start < b.end && a.end > b.start;
	};

	const addOverlap = (shift: Shift) => {
		if (!overlappingTimespans.has(shift.Timespan)) {
			overlappingTimespans.add(shift.Timespan);
			overlappingShifts.push(shift);
		}
	};

	// If a second shifts object is provided, compare first set against second set.
	// Otherwise, compare shifts within the first set.
	const compareAgainst = otherShifts.length > 0 ? otherShifts : allShifts;
	const useCrossComparison = otherShifts.length > 0;

	for (let i = 0; i < allShifts.length; i++) {
		const current = parseTimespan(allShifts[i]?.Timespan || '');
		if (!isValidTimespan(current)) {
			continue;
		}

		const startIndex = useCrossComparison ? 0 : i + 1;
		for (let j = startIndex; j < compareAgainst.length; j++) {
			const other = parseTimespan(compareAgainst[j]?.Timespan || '');
			if (!isValidTimespan(other)) {
				continue;
			}

			if (hasOverlap(current, other)) {
				addOverlap(allShifts[i] as Shift);
				if (!useCrossComparison) {
					addOverlap(compareAgainst[j] as Shift);
				}
			}
		}
	}

	return overlappingShifts;
};

// Check if a volunteer exists
const checkVolunteerExists = async (day: string, task: string, shift: string, volunteer: Volunteer) => {
	const shifts: Record<string, Shift> = await repo.getShiftsByDayAndTask(day, task);
	const volunteers: Record<string, Volunteer> = Object.values(shifts).find((s) => s.Timespan === shift)?.Volunteers || {};

	return Object.values(volunteers).some((v: Volunteer) => v.FirstName === volunteer.FirstName && v.LastName === volunteer.LastName && v.Email === volunteer.Email);
};

export default {
	getVolunteers,
	getShiftsOfVolunteer,
	formatShiftsOfVolunteer,
	getFormattedShiftsOfVolunteer,
	getShiftsByDayAndTask,
	editDayTimes,
	removeTask,
	addShift,
	addVolunteer,
	removeVolunteer,
	getOverlappingShifts,
	checkVolunteerExists,
};
