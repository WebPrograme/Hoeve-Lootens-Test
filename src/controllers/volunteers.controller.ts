import { type Request, type Response } from 'express';
import volunteersService from '../services/volunteers.service.js';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../errors.js';
import type { Day, Volunteer, Shift, Task, AddShiftRequest, VolunteerTransfer, RemoveVolunteersRequest } from '../types/volunteers.type.js';
import { sendTransferEmail, sendVolunteerEmail } from '../emails/volunteers.email.js';
import logger from '../helpers/logger.helper.js';

// Get all volunteers
export const getVolunteers = async (req: Request, res: Response) => {
	const volunteers = await volunteersService.getVolunteers();

	if (!volunteers) {
		throw new NotFoundError('No volunteers found');
	}

	res.status(200).json(volunteers);
};

// Get all public volunteers (without sensitive information
export const getPublicVolunteers = async (req: Request, res: Response) => {
	const volunteers = await volunteersService.getVolunteers();

	if (!volunteers) {
		throw new NotFoundError('No volunteers found');
	}

	// Remove sensitive data
	Object.keys(volunteers).forEach((day) => {
		Object.keys(volunteers[day]['Tasks']).forEach((task) => {
			Object.keys(volunteers[day]['Tasks'][task]).forEach((shift) => {
				volunteers[day]['Tasks'][task][shift] = {
					MaxVolunteers: volunteers[day]['Tasks'][task][shift].MaxVolunteers,
					Volunteers: volunteers[day]['Tasks'][task][shift].hasOwnProperty('Volunteers') ? Object.keys(volunteers[day]['Tasks'][task][shift].Volunteers).length : 0,
				};
			});
		});
	});

	// Remove unavailable shifts
	Object.keys(volunteers).forEach((day) => {
		const start = volunteers[day].StartDate ? new Date(volunteers[day].StartDate) : new Date();
		const end = volunteers[day].EndDate ? new Date(volunteers[day].EndDate) : new Date();
		const now = new Date();

		if (now < start || now > end) {
			delete volunteers[day];
		}
	});

	res.status(200).json(volunteers);
};

// Remove a task
export const removeTask = async (req: Request, res: Response) => {
	const day: string = req.body.Day as string;
	const task: string = req.body.TaskName as string;

	const result = await volunteersService.removeTask(day, task);

	if (!result) {
		throw new NotFoundError(`Task ${task} on day ${day} not found`);
	}

	// Log the removal of the task
	logger.addLog(
		{
			Category: 'Volunteers',
			Action: 'Remove Task',
			Description: `Removed task ${task} on day ${day}`,
			DeepInfo: { day, task },
		},
		req,
	);

	res.status(200).json({ message: `Task ${task} on day ${day} removed successfully` });
};

// Add a shift
export const addShift = async (req: Request, res: Response) => {
	const day: string = req.body.Day as string;
	const task: string = req.body.TaskName as string;
	let shifts: Record<string, Shift> = req.body.Shifts as Record<string, Shift>;

	// Get the existing shifts for the task
	const existingShifts = await volunteersService.getShiftsByDayAndTask(day, task);
	const existingShiftsRecord: Record<string, Shift> = {};
	Object.values(existingShifts).forEach((shift) => {
		existingShiftsRecord[shift.Timespan] = shift;
	});

	if (existingShifts) {
		shifts = { ...existingShiftsRecord, ...shifts };
	}

	// Check if there are shifts that overlap each other
	const overlappingShifts = await volunteersService.getOverlappingShifts(shifts);
	if (Object.keys(overlappingShifts).length > 0) {
		throw new ValidationError(
			`The following shifts overlap: ${Object.values(overlappingShifts)
				.map((s: Shift) => s.Timespan)
				.join(', ')}`,
		);
	}

	const promises = Object.keys(shifts).map((shift) => volunteersService.addShift(day, task, shifts[shift] as Shift));
	await Promise.all(promises);

	// Log the addition of the shifts
	logger.addLog(
		{
			Category: 'Volunteers',
			Action: 'Add Shifts',
			Description: `Added shifts for task ${task} on day ${day}`,
			DeepInfo: { day, task, shifts },
		},
		req,
	);

	res.status(200).json({ message: `Shifts added successfully for task ${task} on day ${day}` });
};

// Edit day times
export const editDayTimes = async (req: Request, res: Response) => {
	const day: string = req.body.Day as string;
	const startDate: string | undefined = req.body.StartDate as string | undefined;
	const endDate: string | undefined = req.body.EndDate as string | undefined;

	if (!startDate && !endDate) {
		throw new ValidationError('At least one of StartDate or EndDate must be provided');
	}

	// Set the start and end dates for the day
	await volunteersService.editDayTimes(day, startDate, endDate);

	// Log the edit of the day times
	logger.addLog(
		{
			Category: 'Volunteers',
			Action: 'Edit Day Times',
			Description: `Edited day times for day ${day}`,
			DeepInfo: { day, startDate, endDate },
		},
		req,
	);

	res.status(200).json({ message: `Day times edited successfully for day ${day}` });
};

// Add Volunteer
export const addVolunteer = async (req: Request, res: Response) => {
	const shifts: AddShiftRequest[] = req.body.Shifts as AddShiftRequest[];
	const volunteer: Volunteer = req.body.Volunteer as Volunteer;

	// Convert the shifts array into a record for easier processing
	const shiftsRecord: Record<string, Shift> = {};
	shifts.forEach((shift) => {
		if (!shiftsRecord[shift.Day + '_' + shift.TaskName + '_' + shift.Shift]) {
			shiftsRecord[shift.Day + '_' + shift.TaskName + '_' + shift.Shift] = { MaxVolunteers: 0, Timespan: shift.Shift, Volunteers: {} };
		}
	});

	// Get the shifts for the volunteer's tasks and check if they overlap with any existing shifts
	const existingShifts: Record<string, Shift> = await volunteersService.getShiftsOfVolunteer(volunteer);
	const overlappingShifts = await volunteersService.getOverlappingShifts(shiftsRecord, existingShifts);

	if (Object.keys(overlappingShifts).length > 0) {
		throw new ValidationError(
			`The following shifts overlap with existing shifts for the volunteer: ${Object.values(overlappingShifts)
				.map((s: Shift) => s.Timespan)
				.join(', ')}`,
		);
	}

	// Add the volunteer to each shift
	const promises = shifts.map(async (shift) => {
		// Check if there are any shifts that are already full
		const existingShifts = await volunteersService.getShiftsByDayAndTask(shift.Day, shift.TaskName);
		const existingShift = Object.values(existingShifts).find((s: Shift) => s.Timespan === shift.Shift) as Shift;
		if (existingShift && existingShift.Volunteers && Object.values(existingShift.Volunteers as Record<string, Volunteer>).length >= existingShift.MaxVolunteers) {
			throw new ValidationError(`The shift ${shift.Shift} for task ${shift.TaskName} on day ${shift.Day} is already full`);
		}

		const path = `/${shift.Day}/Tasks/${shift.TaskName}/${shift.Shift}/Volunteers/${volunteer.FirstName} ${volunteer.LastName}`;
		return volunteersService.addVolunteer(path, volunteer);
	});
	await Promise.all(promises);

	// Log the addition of the volunteer
	logger.addLog(
		{
			Category: 'Volunteers',
			Action: 'Add Volunteer',
			Description: `Added volunteer ${volunteer.FirstName} ${volunteer.LastName}`,
			DeepInfo: { volunteer },
		},
		req,
	);

	// Concatenate the existing shifts and the new shifts for the email
	const allShifts = { ...existingShifts, ...shiftsRecord };
	const formattedShifts = volunteersService.formatShiftsOfVolunteer(allShifts);
	await sendVolunteerEmail(volunteer, formattedShifts);

	res.status(201).json({ message: `Volunteer ${volunteer.FirstName} ${volunteer.LastName} added successfully` });
};

// Transfer Volunteers
export const transferVolunteer = async (req: Request, res: Response) => {
	const firstVolunteer = req.body.FirstVolunteer as VolunteerTransfer;
	const secondVolunteer = req.body.SecondVolunteer as VolunteerTransfer;
	const isBlankVolunteer = (volunteer: Volunteer | Record<string, unknown>) => Object.prototype.hasOwnProperty.call(volunteer, 'Blank');
	const shiftKey = (transfer: VolunteerTransfer) => `${transfer.Day}_${transfer.TaskName}_${transfer.Shift}`;
	const volunteerName = (volunteer: Volunteer) => `${volunteer.FirstName} ${volunteer.LastName}`;

	// Check if the volunteers are the same
	if (firstVolunteer.Volunteer === secondVolunteer.Volunteer) {
		throw new ValidationError('Cannot transfer the same volunteer');
	}

	if (isBlankVolunteer(firstVolunteer.Volunteer)) {
		throw new ValidationError('The first volunteer does not exist in the specified shift');
	}

	// Check if the volunteers exist in the shifts
	const [firstVolunteerExists, firstVolunteerAlreadyInSecondShift] = await Promise.all([
		volunteersService.checkVolunteerExists(firstVolunteer.Day, firstVolunteer.TaskName, firstVolunteer.Shift, firstVolunteer.Volunteer as Volunteer),
		volunteersService.checkVolunteerExists(secondVolunteer.Day, secondVolunteer.TaskName, secondVolunteer.Shift, firstVolunteer.Volunteer as Volunteer),
	]);

	if (!firstVolunteerExists || firstVolunteerAlreadyInSecondShift) {
		throw new ValidationError('The first volunteer does not exist in the specified shift');
	}

	if (!isBlankVolunteer(secondVolunteer.Volunteer)) {
		const [secondVolunteerExists, secondVolunteerAlreadyInFirstShift] = await Promise.all([
			volunteersService.checkVolunteerExists(secondVolunteer.Day, secondVolunteer.TaskName, secondVolunteer.Shift, secondVolunteer.Volunteer as Volunteer),
			volunteersService.checkVolunteerExists(firstVolunteer.Day, firstVolunteer.TaskName, firstVolunteer.Shift, secondVolunteer.Volunteer as Volunteer),
		]);

		if (!secondVolunteerExists || secondVolunteerAlreadyInFirstShift) {
			throw new ValidationError('The second volunteer does not exist in the specified shift');
		}
	}

	// Check if the new shifts would overlap with any existing shifts for the volunteers
	const firstVolunteerShifts = await volunteersService.getShiftsOfVolunteer(firstVolunteer.Volunteer as Volunteer);
	delete firstVolunteerShifts[shiftKey(firstVolunteer)];
	const secondVolunteerIsBlank = isBlankVolunteer(secondVolunteer.Volunteer);
	const secondVolunteerShifts = !secondVolunteerIsBlank ? await volunteersService.getShiftsOfVolunteer(secondVolunteer.Volunteer as Volunteer) : {};
	if (!secondVolunteerIsBlank) {
		delete secondVolunteerShifts[shiftKey(secondVolunteer)];
	}
	const firstVolunteerNewShift: Record<string, Shift> = {
		[shiftKey(firstVolunteer)]: {
			MaxVolunteers: 0,
			Timespan: firstVolunteer.Shift,
			Volunteers: { [volunteerName(firstVolunteer.Volunteer as Volunteer)]: firstVolunteer.Volunteer as Volunteer },
		},
	};

	const secondVolunteerNewShift: Record<string, Shift> = !secondVolunteerIsBlank
		? {
				[shiftKey(secondVolunteer)]: {
					MaxVolunteers: 0,
					Timespan: secondVolunteer.Shift,
					Volunteers: {
						[volunteerName(secondVolunteer.Volunteer as Volunteer)]: secondVolunteer.Volunteer as Volunteer,
					},
				},
			}
		: {};
	const [firstVolunteerOverlappingShifts, secondVolunteerOverlappingShifts] = await Promise.all([
		volunteersService.getOverlappingShifts(firstVolunteerNewShift, firstVolunteerShifts),
		!secondVolunteerIsBlank ? volunteersService.getOverlappingShifts(secondVolunteerNewShift, secondVolunteerShifts) : Promise.resolve({}),
	]);

	if (Object.keys(firstVolunteerOverlappingShifts).length > 0 || Object.keys(secondVolunteerOverlappingShifts).length > 0) {
		throw new ValidationError('The new shifts would overlap with existing shifts for the volunteers');
	}

	// Remove the volunteers from their current shifts
	await volunteersService.removeVolunteer(`/${firstVolunteer.Day}/Tasks/${firstVolunteer.TaskName}/${firstVolunteer.Shift}`, firstVolunteer.Volunteer as Volunteer);
	if (!secondVolunteerIsBlank) {
		await volunteersService.removeVolunteer(`/${secondVolunteer.Day}/Tasks/${secondVolunteer.TaskName}/${secondVolunteer.Shift}`, secondVolunteer.Volunteer as Volunteer);
	}

	// Add the volunteers to their new shifts
	await volunteersService.addVolunteer(
		`/${secondVolunteer.Day}/Tasks/${secondVolunteer.TaskName}/${secondVolunteer.Shift}/Volunteers/${volunteerName(firstVolunteer.Volunteer as Volunteer)}`,
		firstVolunteer.Volunteer as Volunteer,
	);
	if (!secondVolunteerIsBlank) {
		await volunteersService.addVolunteer(
			`/${firstVolunteer.Day}/Tasks/${firstVolunteer.TaskName}/${firstVolunteer.Shift}/Volunteers/${volunteerName(secondVolunteer.Volunteer as Volunteer)}`,
			secondVolunteer.Volunteer as Volunteer,
		);
	}

	// Log the transfer of the volunteers
	logger.addLog(
		{
			Category: 'Volunteers',
			Action: 'Transfer Volunteers',
			Description: `Transferred volunteers ${volunteerName(firstVolunteer.Volunteer as Volunteer)} and ${
				secondVolunteerIsBlank ? 'blank volunteer' : volunteerName(secondVolunteer.Volunteer as Volunteer)
			}`,
			DeepInfo: { firstVolunteer, secondVolunteer },
		},
		req,
	);

	// Send email notifications to the volunteers
	const emailPromises = [];
	emailPromises.push(
		(async () => {
			const firstVolunteerFormattedShifts = await volunteersService.getFormattedShiftsOfVolunteer(firstVolunteer.Volunteer as Volunteer);
			sendTransferEmail(firstVolunteer.Volunteer as Volunteer, firstVolunteerFormattedShifts);
		})(),
	);
	if (!secondVolunteerIsBlank) {
		emailPromises.push(
			(async () => {
				const secondVolunteerFormattedShifts = await volunteersService.getFormattedShiftsOfVolunteer(secondVolunteer.Volunteer as Volunteer);
				sendTransferEmail(secondVolunteer.Volunteer as Volunteer, secondVolunteerFormattedShifts);
			})(),
		);
	}

	await Promise.all(emailPromises);
	res.status(200).json({ message: 'Volunteers transferred successfully' });
};

// Remove Volunteers
export const removeVolunteers = async (req: Request, res: Response) => {
	const volunteersToRemove: RemoveVolunteersRequest['Volunteers'] = req.body.Volunteers as RemoveVolunteersRequest['Volunteers'];

	const promises = volunteersToRemove.map(async (volunteer) => {
		const volunteerExists = await volunteersService.checkVolunteerExists(volunteer.Day, volunteer.TaskName, volunteer.Shift, volunteer.Volunteer);
		if (!volunteerExists) {
			throw new ValidationError(`Volunteer ${volunteer.Volunteer.FirstName} ${volunteer.Volunteer.LastName} does not exist in the specified shift`);
		}
		const path = `/${volunteer.Day}/Tasks/${volunteer.TaskName}/${volunteer.Shift}`;
		return volunteersService.removeVolunteer(path, volunteer.Volunteer);
	});
	await Promise.all(promises);

	logger.addLog(
		{
			Category: 'Volunteers',
			Action: 'Remove Volunteers',
			Description: `Removed ${volunteersToRemove.length} volunteers`,
			DeepInfo: { volunteersToRemove },
		},
		req,
	);

	res.status(200).json({ message: 'Volunteers removed successfully' });
};
