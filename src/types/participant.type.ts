export enum PayMethods {
	Payconiq = 'Payconiq',
	Overschrijving = 'Overschrijving',
	NietBetaald = 'Niet Betaald',
	Gratis = 'Gratis',
	Cash = 'Cash',
}

export interface Participant {
	FirstName: string;
	LastName: string;
	Email: string;
	Phone: string;
	Address: string;
	UserCode: string;
	Event: string;
	Amount: number;
	Quantity: number;
	CreatedAt: string;
	Options?: Record<string, any>;
	QR?: string;
	ScannedQuantity?: number;
	PayMethod: PayMethods;
	PayDate: string;
}
