import { db } from '../configs/firebase.js';
import type { Shift, Volunteer } from '../types/volunteers.type.js';

// Get all volunteers
const getVolunteers = async () => {
	const volunteers = await db.ref('Volunteers').get();
	return volunteers.val() || {};
};

// Get all shifts by day and task
const getShiftsByDayAndTask = async (dayName: string, taskName: string) => {
	const shifts = await db.ref(`Volunteers/${dayName}/Tasks/${taskName}`).get();
	return shifts.val() || {};
};

// Remove a task
const removeTask = async (day: string, task: string) => {
	await db.ref(`Volunteers/${day}/Tasks/${task}`).remove();
	return true;
};

// Add a shift
const addShift = async (day: string, task: string, shift: Shift) => {
	await db.ref(`Volunteers/${day}/Tasks/${task}/${shift.Timespan}`).set(shift);
	return true;
};

// Edit day times
const editDayTimes = async (day: string, startDate: string | undefined, endDate: string | undefined) => {
	if (startDate != 'null') await db.ref(`Volunteers/${day}/StartDate`).set(startDate);
	if (endDate != 'null') await db.ref(`Volunteers/${day}/EndDate`).set(endDate);
	return true;
};

// Add Volunteer
const addVolunteer = async (path: string, data: Volunteer) => {
	await db.ref(`Volunteers/${path}`).set(data);
	return true;
};

// Remove Volunteer
const removeVolunteer = async (path: string, volunteer: Volunteer) => {
	await db.ref(`Volunteers/${path}/Volunteers/${volunteer.FirstName + ' ' + volunteer.LastName}`).remove();
	return true;
};

export default {
	getVolunteers,
	getShiftsByDayAndTask,
	removeTask,
	addShift,
	editDayTimes,
	addVolunteer,
	removeVolunteer,
};
