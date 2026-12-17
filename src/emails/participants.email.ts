import postmark, { templateIDS } from '../configs/postmark.js';
import { sendErrorEmail } from './basics.email.js';

export const sendParticipantEmail = async (participantData: any) => {
	try {
		await postmark.sendEmailWithTemplate({
			From: 'els@hoevelootens.be',
			ReplyTo: 'noreply@hoevelootens.be',
			To: participantData.Email,
			TemplateId: templateIDS.participantConfirmation[participantData.Type as keyof typeof templateIDS.participantConfirmation],
			TemplateModel: participantData,
			MessageStream: 'event',
			TrackOpens: true,
			Tag: participantData.Type,
		});
	} catch (error) {
		sendErrorEmail('Participant Email', { participantData }, error);
		throw new Error('Failed to send participant email');
	}
};

export const sendPaymentReminderEmail = async (participantData: any) => {
	try {
		await postmark.sendEmailWithTemplate({
			From: 'els@hoevelootens.be',
			ReplyTo: 'noreply@hoevelootens.be',
			To: participantData.Email,
			TemplateId: templateIDS.participantPaymentReminder,
			TemplateModel: participantData,
			MessageStream: 'event',
			TrackOpens: true,
			Tag: 'Payment Reminder',
		});
	} catch (error) {
		sendErrorEmail('Payment Reminder Email', { participantData }, error);
		throw new Error('Failed to send payment reminder email:' + (error as Error).message);
	}
};
