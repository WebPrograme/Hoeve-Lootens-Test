import postmark from '../configs/postmark.js';
import { sendErrorEmail } from './basics.email.js';
import type { FormWithSubmissions, FormSubmission } from '../types/forms.type.js';

const formatSubmissionValues = (values: Record<string, string | number | boolean>) => {
	return Object.entries(values)
		.map(([key, value]) => `${key}: ${value}`)
		.join('\n');
};

export const sendFormSubmissionEmail = async (recipient: string, form: FormWithSubmissions, submission: FormSubmission) => {
	try {
		await postmark.sendEmail({
			From: 'els@hoevelootens.be',
			ReplyTo: 'noreply@hoevelootens.be',
			To: recipient,
			MessageStream: 'event',
			TrackOpens: true,
			Tag: 'Form Submission',
			Subject: `Nieuwe inzending: ${form.Name}`,
			TextBody: `Er is een nieuwe inzending voor het formulier "${form.Name}".\n\nInzending ID: ${submission.ID}\n\nInzending Details:\n${formatSubmissionValues(submission.Values as Record<string, string | number | boolean>)}\n\nTijdstip: ${new Date().toLocaleString()}`,
		});
	} catch (error) {
		sendErrorEmail('Form Submission Email', { submission }, error);
		throw new Error('Failed to send form submission email');
	}
};
