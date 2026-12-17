import type { Request, Response } from 'express';
import bancontactService from '../services/bancontact.service.js';
import { getPaymentPurpose } from '../services/payments/index.js';
import { ValidationError } from '../errors.js';
import connectionManager from '../websocket/connectionManager.js';
import type { PaymentPurposeName } from '../types/bancontact.type.js';

// POST /create-qr/:purpose — create a Bancontact payment for an event ticket, a table order, ...
export const createQr = async (req: Request, res: Response) => {
	const purpose = getPaymentPurpose(req.params.purpose as PaymentPurposeName);

	const input = purpose.schema.safeParse(req.body);
	if (!input.success) {
		throw new ValidationError('Validation failed');
	}

	const payment = await purpose.prepare(input.data);
	const links = await bancontactService.createPayment({ ...payment, callbackUrl: bancontactService.getCallbackUrl(purpose.name) });

	res.status(200).json({ status: 200, result: links });
};

// POST /callback/:purpose — Bancontact tells us the status of a payment changed
export const callback = async (req: Request, res: Response) => {
	const purpose = getPaymentPurpose(req.params.purpose as PaymentPurposeName);
	const { paymentId } = req.body as { paymentId: string };

	// Never trust the callback body (anyone can POST to this URL): ask Bancontact for the real payment
	const payment = await bancontactService.getPayment(paymentId);

	// Bancontact retries until it gets a 200, so always answer, also for statuses we ignore
	if (payment.status !== 'SUCCEEDED') {
		res.status(200).json({ message: `Payment status ${payment.status} ignored` });
		return;
	}

	const extra = await purpose.onSucceeded(payment);

	// Tell the payer's page (registered on the websocket with {"id": <reference>}) that it is paid
	if (payment.reference) {
		connectionManager.sendToConnection(payment.reference, {
			type: 'payment',
			purpose: purpose.name,
			ref: payment.reference,
			status: payment.status,
			...extra,
		});
	}

	res.status(200).json({ message: 'Payment successful' });
};

// GET /payments — list succeeded payments
export const getPayments = async (req: Request, res: Response) => {
	const page = parseInt(req.query.page as string, 10);

	const payments = await bancontactService.getPayments(page);

	res.status(200).json(payments);
};

// GET /iban/:paymentnumber — IBAN of the payer, for refunds
export const getIBAN = async (req: Request, res: Response) => {
	const { paymentnumber } = req.params as { paymentnumber: string };

	const iban = await bancontactService.getIBAN(paymentnumber);

	res.status(200).json({ iban: iban.iban });
};
