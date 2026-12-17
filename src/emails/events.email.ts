import postmark from '../configs/postmark.js';
import type { EventRequest } from '../types/events.type.js';

export const sendApplicantConfirmationEmail = async (eventRequestData: EventRequest) => {
	await postmark.sendEmail({
		From: 'els@hoevelootens.be',
		ReplyTo: 'noreply@hoevelootens.be',
		To: eventRequestData.Applicant.Email,
		MessageStream: 'event',
		Tag: 'Event Request',
		Subject: `Hoeve Lootens - Event aanvraag: ${eventRequestData.Name}`,
		TextBody: `Beste ${eventRequestData.Applicant.Name.split(' ')[0]},\n\nBedankt voor je aanvraag voor het evenement "${
			eventRequestData.Name
		}". We zullen je aanvraag zo snel mogelijk bekijken en je op de hoogte houden van de status.\n\nMet vriendelijke groeten,\nHoeve Lootens`,
	});
};

export const sendAdminNotificationEmail = async (eventRequestData: EventRequest) => {
	await postmark.sendEmail({
		From: 'els@hoevelootens.be',
		ReplyTo: 'noreply@hoevelootens.be',
		To: 'liesbeth@hoevelootens.be',
		MessageStream: 'event',
		Tag: 'Event Request',
		Subject: `Hoeve Lootens - Event aanvraag: ${eventRequestData.Name}`,
		TextBody: `Beste Liesbeth,\n\nEr is een nieuwe aanvraag voor het evenement "${eventRequestData.Name}". Hier zijn de details:\n\nNaam: ${eventRequestData.Name}\nDatum: ${new Date(
			eventRequestData.Date,
		).toLocaleDateString(
			'nl-BE',
		)}\nRuimte: ${eventRequestData.Space}\nType (indien bekend): ${eventRequestData.Type || 'Niet bekend'}\nAantal personen (indien toepasselijk): ${
			eventRequestData.EstimatedParticipants || 'Niet bekend'
		}\nBericht: ${eventRequestData.Message || 'Geen bericht'}\n\nAanvrager:\nNaam: ${eventRequestData.Applicant.Name}\nEmail: ${eventRequestData.Applicant.Email}\nTelefoon: ${
			eventRequestData.Applicant.Phone
		}\n\nMet vriendelijke groeten,\nHoeve Lootens`,
	});
};
