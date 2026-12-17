import type { ZodType } from 'zod';
import type { OrderID } from './table-ordering.type.js';

export type BancontactPaymentStatus = 'PENDING' | 'IDENTIFIED' | 'AUTHORIZED' | 'AUTHORIZATION_FAILED' | 'EXPIRED' | 'FAILED' | 'CANCELLED' | 'SUCCEEDED';

// What we send to POST /v3/payments
export interface BancontactCreatePaymentRequest {
	amount: number; // in cents
	reference: string;
	description: string;
	returnUrl: string;
	callbackUrl: string;
}

// What GET /v3/payments/{id} returns (only the fields we use)
export interface BancontactPayment {
	paymentId: string;
	status: BancontactPaymentStatus;
	amount: number; // in cents
	reference?: string;
	description?: string;
}

export interface BancontactQrLinks {
	qr: string;
	deeplink: string;
}

export type PaymentPurposeName = 'events' | 'table-ordering';

// Everything a purpose needs to fill in for Bancontact (callbackUrl is added by the controller)
export type PreparedPayment = Omit<BancontactCreatePaymentRequest, 'callbackUrl'>;

export interface PaymentPurpose<TInput> {
	name: PaymentPurposeName;
	// Validates the body of POST /create-qr/:purpose
	schema: ZodType<TInput>;
	// Turns the request into a Bancontact payment (amount, reference, ...)
	prepare: (input: TInput) => Promise<PreparedPayment>;
	// Runs once Bancontact confirms the payment SUCCEEDED. The payment was fetched from the
	// Bancontact API, so it can be trusted. Returns extra fields for the payer's websocket message.
	onSucceeded: (payment: BancontactPayment) => Promise<Record<string, unknown>>;
}

// Request bodies for POST /create-qr/:purpose
export interface BancontactQrEventsRequest {
	Amount: number;
	UserCode: string;
	Event: string;
}

export interface BancontactQrTableOrderingRequest {
	OrderID: OrderID;
}
