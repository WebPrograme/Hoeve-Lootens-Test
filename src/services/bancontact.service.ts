import { AppError } from '../errors.js';
import type { BancontactCreatePaymentRequest, BancontactPayment, BancontactQrLinks, PaymentPurposeName } from '../types/bancontact.type.js';

const API_URL = 'https://merchant.api.bancontact.net/v3';
const DEFAULT_CALLBACK_BASE_URL = 'https://hoeve-lootens.onrender-test.com';

// Every call goes through here: same headers, and a clear error when Bancontact says no
const request = async <T>(path: string, init: { method: 'GET' | 'POST'; body?: unknown } = { method: 'GET' }): Promise<T> => {
	const response = await fetch(API_URL + path, {
		method: init.method,
		body: init.body === undefined ? null : JSON.stringify(init.body),
		headers: {
			'Content-Type': 'application/json',
			Authorization: 'Bearer ' + process.env.PAYCONIQ_API_TOKEN,
		},
	});

	const body = await response.json().catch(() => null);

	if (!response.ok) {
		const reason = body?.message ? `: ${body.message}` : '';
		throw new AppError(502, `Bancontact API error (${response.status})${reason}`);
	}

	return body as T;
};

// Where Bancontact should send the status of a payment for this purpose
export const getCallbackUrl = (purpose: PaymentPurposeName): string => {
	const base = (process.env.PAYCONIQ_CALLBACK_BASE_URL ?? DEFAULT_CALLBACK_BASE_URL).replace(/\/$/, '');
	return `${base}/api/bancontact/callback/${purpose}`;
};

// Create a payment and return its QR code + deeplink
export const createPayment = async (payment: BancontactCreatePaymentRequest): Promise<BancontactQrLinks> => {
	const result = await request<{ _links?: { qrcode?: { href: string }; deeplink?: { href: string } } }>('/payments', {
		method: 'POST',
		body: { ...payment, currency: 'EUR' },
	});

	const qr = result?._links?.qrcode?.href;
	const deeplink = result?._links?.deeplink?.href;
	if (!qr || !deeplink) {
		throw new AppError(502, 'Bancontact API did not return a QR code');
	}

	return { qr, deeplink };
};

// Get a payment by its Bancontact payment ID (the source of truth for callbacks)
export const getPayment = async (paymentId: string): Promise<BancontactPayment> => {
	return request<BancontactPayment>('/payments/' + encodeURIComponent(paymentId));
};

// Get all succeeded payments, 50 per page
export const getPayments = async (page: number = 0) => {
	return request(`/payments/search?page=${page}&size=50`, {
		method: 'POST',
		body: {
			from: new Date('2018-08-01T00:10:10.000Z').toISOString(),
			to: new Date().toISOString(),
			paymentStatuses: ['SUCCEEDED'],
		},
	});
};

// Get the IBAN of whoever paid, for refunds
export const getIBAN = async (paymentnumber: string): Promise<{ iban: string }> => {
	return request<{ iban: string }>('/payments/' + encodeURIComponent(paymentnumber) + '/debtor/refundIban');
};

export default { getCallbackUrl, createPayment, getPayment, getPayments, getIBAN };
