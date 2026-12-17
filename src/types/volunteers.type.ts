export interface Volunteer {
	Address: string;
	Email: string;
	FirstName: string;
	LastName: string;
	Phone: string;
}

export interface Day {
	Tasks: Record<string, Task>;
	StartDate?: string;
	EndDate?: string;
}

export interface Task {
	Shifts: Record<string, Shift>;
}

export interface Shift {
	MaxVolunteers: number;
	Timespan: string;
	Volunteers: Record<string, Volunteer> | null;
}

export interface AddShiftRequest {
	Day: string;
	TaskName: string;
	Shift: string;
}

export interface VolunteerTransfer {
	Day: string;
	TaskName: string;
	Shift: string;
	Volunteer: Volunteer | Record<'Blank', true>;
}

export interface VolunteerTransferRequest {
	FirstVolunteer: VolunteerTransfer;
	SecondVolunteer: VolunteerTransfer;
}

export interface FormatShiftsOfVolunteer {
	Date: string;
	Task: string;
	StartTime: string;
	EndTime: string;
}

export interface EditDayTimesRequest {
	Day: string;
	StartDate?: string;
	EndDate?: string;
}

export interface RemoveVolunteersRequest {
	Volunteers: {
		Day: string;
		TaskName: string;
		Shift: string;
		Volunteer: Volunteer;
	}[];
}
