import { ServerClient } from 'postmark';
import dotenv from 'dotenv';

dotenv.config({
	quiet: true,
});

const token = process.env.POSTMARK_API_TOKEN || '';
const client = new ServerClient(token);
const templateIDS = {
	participantConfirmation: { QR: 33410907, Quiz: 33417094, Food: 33417110 },
	participantPaymentReminder: 41019456,
	volunteerConfirmation: 33465947,
	volunteerTransfer: 33465949,
};
const templateNamesToIDs = {
	'Nieuwe Medewerker': 33465947,
	'Transfer Medewerker': 33465949,
	'Payment Reminder': 41019456,
	QR: 33410907,
	Quiz: 33417094,
	Food: 33417110,
};

// Export client and template IDs
export default client;
export { templateIDS, templateNamesToIDs, token };
