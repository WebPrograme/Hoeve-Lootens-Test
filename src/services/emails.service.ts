import { token, templateIDS, templateNamesToIDs } from '../configs/postmark.js';
import type { EditedTemplate } from '../types/emails.type.js';
import { sendEmailWithHTML } from '../emails/basics.email.js';

const getSendedEmails = async (offset: number, count: number) => {
	const response = await fetch(`https://api.postmarkapp.com/messages/outbound?count=${count}&offset=${offset}`, {
		method: 'GET',
		headers: {
			'X-Postmark-Server-Token': token,
		},
	});

	const data = await response.json();
	return data;
};

const getSendedEmailById = async (id: string) => {
	const response = await fetch(`https://api.postmarkapp.com/messages/outbound/${id}`, {
		method: 'GET',
		headers: {
			'X-Postmark-Server-Token': token,
		},
	});

	const data = await response.json();
	return data;
};

// Get Templates
const getTemplates = async () => {
	const allIDs = [
		templateIDS.participantConfirmation.QR,
		templateIDS.participantConfirmation.Quiz,
		templateIDS.participantConfirmation.Food,
		templateIDS.volunteerConfirmation,
		templateIDS.volunteerTransfer,
		templateIDS.participantPaymentReminder,
	]; // List of all editable template IDs
	let promises: Promise<any>[] = [];

	for (const id of allIDs) {
		promises.push(
			fetch(`https://api.postmarkapp.com/templates/${id}`, {
				method: 'GET',
				headers: {
					'X-Postmark-Server-Token': token,
				},
			}).then((response) => response.json()),
		);
	}

	return await Promise.all(promises);
};

// Edit Template
const editTemplate = async (template: EditedTemplate) => {
	const templateID = templateNamesToIDs[template.TemplateName as keyof typeof templateNamesToIDs];

	if (!templateID) {
		throw new Error(`Template ID not found for template name: ${template.TemplateName}`);
	}

	const response = await fetch(`https://api.postmarkapp.com/templates/${templateID}`, {
		method: 'PUT',
		headers: {
			'X-Postmark-Server-Token': token,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify(template.Template),
	});

	const data = await response.json();
	return data;
};

// Resend Email
const resendEmail = async (HTML: string, Subject: string, Tag: string, NewEmail: string) => {
	await sendEmailWithHTML(NewEmail, Subject, HTML, Tag);
};

export default { getSendedEmails, getSendedEmailById, getTemplates, editTemplate, resendEmail };
