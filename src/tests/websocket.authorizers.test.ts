// src/tests/websocket.authorizers.test.ts

import { firebaseChannelAuthorizer } from '../websocket/authorizers.js';
import { auth } from '../configs/firebase.js';

jest.mock('../configs/firebase.js', () => ({
	auth: { verifyIdToken: jest.fn() },
}));

const mockedVerify = auth.verifyIdToken as jest.Mock;

describe('firebaseChannelAuthorizer', () => {
	beforeEach(() => jest.clearAllMocks());

	it('denies without a token and does not call Firebase', async () => {
		expect(await firebaseChannelAuthorizer('orders', undefined)).toBe(false);
		expect(await firebaseChannelAuthorizer('orders', '')).toBe(false);
		expect(mockedVerify).not.toHaveBeenCalled();
	});

	it('allows the orders channel for an allowed email', async () => {
		mockedVerify.mockResolvedValue({ email: 'ober@hoevelootens.be' });

		expect(await firebaseChannelAuthorizer('orders', 'token')).toBe(true);
		expect(mockedVerify).toHaveBeenCalledWith('token');
	});

	it('denies the orders channel for any other email', async () => {
		mockedVerify.mockResolvedValue({ email: 'random@gmail.com' });

		expect(await firebaseChannelAuthorizer('orders', 'token')).toBe(false);
	});

	it('denies an unknown channel even with a valid token', async () => {
		mockedVerify.mockResolvedValue({ email: 'ober@hoevelootens.be' });

		expect(await firebaseChannelAuthorizer('secrets' as any, 'token')).toBe(false);
	});

	it('rejects when the token is invalid (the server turns this into "Not authorized")', async () => {
		mockedVerify.mockRejectedValue(new Error('expired'));

		await expect(firebaseChannelAuthorizer('orders', 'bad')).rejects.toThrow('expired');
	});
});
