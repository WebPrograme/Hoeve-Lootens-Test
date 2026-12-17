import participantsService from '../participants.service.js';
import eventsService from '../events.service.js';
import createQRCode from '../../helpers/qrcode.helper.js';
import { sendParticipantEmail } from '../../emails/participants.email.js';
import { NotFoundError, ValidationError } from '../../errors.js';
import { createQrEventsSchema } from '../../validators/bancontact.validator.js';
import type { BancontactPayment, BancontactQrEventsRequest, PaymentPurpose } from '../../types/bancontact.type.js';

// The description is "<UserCode>-<Event>". UserCodes never contain a dash, event names may.
const parseDescription = (payment: BancontactPayment): { userCode: string; event: string } => {
	const userCode = payment.reference ?? '';
	const prefix = `${userCode}-`;

	if (!userCode || !payment.description?.startsWith(prefix)) {
		throw new ValidationError(`Payment ${payment.paymentId} is not an event payment`);
	}

	return { userCode, event: payment.description.slice(prefix.length) };
};

export const eventsPayment: PaymentPurpose<BancontactQrEventsRequest> = {
	name: 'events',
	schema: createQrEventsSchema,

	prepare: async ({ Amount, UserCode, Event }) => ({
		amount: Math.round(Amount * 100),
		reference: UserCode,
		description: `${UserCode}-${Event}`,
		returnUrl: `https://www.hoevelootens.be/success/?usercode=${encodeURIComponent(UserCode)}&event=${encodeURIComponent(Event)}&type=event`,
	}),

	onSucceeded: async (payment) => {
		const { userCode, event } = parseDescription(payment);
		const now = new Date().toISOString().split('T')[0] as string;

		const [participant, eventDetails] = await Promise.all([participantsService.getParticipantByUserCode(event, userCode), eventsService.getEvent(event)]);

		if (!participant) {
			throw new NotFoundError(`Participant with user code ${userCode} not found for event ${event}`);
		}
		if (!eventDetails) {
			throw new NotFoundError(`Event ${event} not found`);
		}

		await participantsService.addPayment(event, userCode, now, 'Payconiq');

		if (eventDetails.Type === 'QR') {
			const qr = await createQRCode(participant.UserCode, eventDetails.Name, eventDetails.ID);
			participant.QR = qr;
			await participantsService.addQrCode(event, userCode, qr);
		}

		sendParticipantEmail({ ...participant, Type: eventDetails.Type });

		return { event };
	},
};

export default eventsPayment;
