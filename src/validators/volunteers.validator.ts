import { z } from 'zod';

export const volunteerSchema = z.object({
	Shifts: z.array(
		z.object({
			Day: z.string().min(1).max(100),
			TaskName: z.string().min(1).max(100),
			Shift: z.string().min(1).max(100),
		}),
	),
	Volunteer: z.object({
		Address: z.string().min(1).max(100),
		Email: z.string().min(1).max(100),
		FirstName: z.string().min(1).max(100),
		LastName: z.string().min(1).max(100),
		Phone: z.string().min(1).max(100),
	}),
});

export const shiftSchema = z.object({
	Day: z.string().min(1).max(100),
	TaskName: z.string().min(1).max(100),
	Shifts: z.record(
		z.string(),
		z.object({
			MaxVolunteers: z.number().int().nonnegative(),
			Timespan: z.string().min(1).max(100),
		}),
	),
});

export const removeTaskSchema = z.object({
	Day: z.string().min(1).max(100),
	TaskName: z.string().min(1).max(100),
});

export const transferVolunteerSchema = z.object({
	FirstVolunteer: z.object({
		Day: z.string().min(1).max(100),
		TaskName: z.string().min(1).max(100),
		Shift: z.string().min(1).max(100),
		Volunteer: z.object({
			Address: z.string().min(1).max(100),
			Email: z.string().min(1).max(100),
			FirstName: z.string().min(1).max(100),
			LastName: z.string().min(1).max(100),
			Phone: z.string().min(1).max(100),
		}),
	}),
	SecondVolunteer: z.object({
		Day: z.string().min(1).max(100),
		TaskName: z.string().min(1).max(100),
		Shift: z.string().min(1).max(100),
		Volunteer: z
			.object({
				Address: z.string().min(1).max(100),
				Email: z.string().min(1).max(100),
				FirstName: z.string().min(1).max(100),
				LastName: z.string().min(1).max(100),
				Phone: z.string().min(1).max(100),
			})
			.or(z.object({ Blank: z.boolean().refine((val) => val === true, { message: 'Blank must be true' }) })),
	}),
});

export const editDayTimesSchema = z.object({
	Day: z.string().min(1).max(100),
	StartDate: z.string().optional(),
	EndDate: z.string().optional(),
});

export const removeVolunteersSchema = z.object({
	Volunteers: z.array(
		z.object({
			Day: z.string().min(1).max(100),
			TaskName: z.string().min(1).max(100),
			Shift: z.string().min(1).max(100),
			Volunteer: z.object({
				Email: z.string().min(1).max(100),
				FirstName: z.string().min(1).max(100),
				LastName: z.string().min(1).max(100),
			}),
		}),
	),
});
