import eventsPayment from './events.payment.js';
import tableOrderingPayment from './table-ordering.payment.js';
import type { PaymentPurpose, PaymentPurposeName } from '../../types/bancontact.type.js';

export const paymentPurposes: Record<PaymentPurposeName, PaymentPurpose<any>> = {
	events: eventsPayment,
	'table-ordering': tableOrderingPayment,
};

export const PAYMENT_PURPOSE_NAMES = Object.keys(paymentPurposes) as PaymentPurposeName[];

export const getPaymentPurpose = (name: PaymentPurposeName): PaymentPurpose<any> => paymentPurposes[name];

export default { paymentPurposes, getPaymentPurpose, PAYMENT_PURPOSE_NAMES };
