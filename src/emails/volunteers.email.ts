import postmark, { templateIDS } from '../configs/postmark.js';
import type { FormatShiftsOfVolunteer } from '../types/volunteers.type.js';
import { sendErrorEmail } from './basics.email.js';

export const sendVolunteerEmail = async (volunteerData: any, shifts: FormatShiftsOfVolunteer[]) => {
	try {
		await postmark.sendEmailWithTemplate({
			From: 'els@hoevelootens.be',
			ReplyTo: 'noreply@hoevelootens.be',
			To: volunteerData.Email,
			TemplateId: templateIDS.volunteerConfirmation,
			TemplateModel: { ...volunteerData, Volunteers: shifts },
			MessageStream: 'event',
			TrackOpens: true,
			Tag: 'Nieuwe Medewerker',
		});
	} catch (error) {
		sendErrorEmail('Volunteer Email', { volunteerData, shifts }, error);
		throw new Error('Failed to send volunteer email');
	}
};

export const sendTransferEmail = async (volunteerData: any, shifts: FormatShiftsOfVolunteer[]) => {
	try {
		await postmark.sendEmailWithTemplate({
			From: 'els@hoevelootens.be',
			ReplyTo: 'noreply@hoevelootens.be',
			To: volunteerData.Email,
			TemplateId: templateIDS.volunteerTransfer,
			TemplateModel: { ...volunteerData, Volunteers: shifts },
			MessageStream: 'event',
			TrackOpens: true,
			Tag: 'Transfer Medewerker',
		});
	} catch (error) {
		sendErrorEmail('Transfer Email', { volunteerData, shifts }, error);
		throw new Error('Failed to send transfer email');
	}
};
