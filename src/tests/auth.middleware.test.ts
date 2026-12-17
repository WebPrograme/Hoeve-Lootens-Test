// src/tests/auth.middleware.test.ts

import { isAuthenticated, checkEmail } from '../middleware/auth.js';
import { auth } from '../configs/firebase.js';
import { UnauthorizedError } from '../errors.js';

jest.mock('../configs/firebase.js', () => ({
	auth: { verifyIdToken: jest.fn(), getUser: jest.fn() },
}));

const mockedVerify = auth.verifyIdToken as jest.Mock;

// isAuthenticated doesn't await its promise chain, so let it settle before asserting
const flush = () => new Promise((resolve) => setImmediate(resolve));

const run = async (headers: Record<string, string> = {}, body?: any) => {
	const req: any = { headers, body };
	const next = jest.fn();
	await isAuthenticated(req, {} as any, next);
	await flush();
	return { req, next, error: next.mock.calls[0]?.[0] };
};

describe('checkEmail', () => {
	it.each(['yarne.gooris@gmail.com', 'yarne.gooris2@gmail.com', 'dekimpeemma@gmail.com', 'ober@hoevelootens.be'])('allows %s', (email) => {
		expect(checkEmail(email)).toBe(true);
	});

	it.each(['random@gmail.com', '', 'hoevelootens.be@evil.com', 'x@hoevelootens.be.evil.com'])('rejects "%s"', (email) => {
		expect(checkEmail(email)).toBe(false);
	});
});

describe('isAuthenticated', () => {
	beforeEach(() => jest.clearAllMocks());

	it('rejects a request without an Authorization header', async () => {
		const { error } = await run();

		expect(error).toBeInstanceOf(UnauthorizedError);
		expect(error.message).toBe('No token provided');
		expect(mockedVerify).not.toHaveBeenCalled();
	});

	it('rejects a header that is not a Bearer token', async () => {
		const { error } = await run({ authorization: 'Basic abc' });

		expect(error.message).toBe('No token provided');
	});

	it('rejects an invalid token', async () => {
		mockedVerify.mockRejectedValue(new Error('expired'));

		const { error } = await run({ authorization: 'Bearer bad' });

		expect(mockedVerify).toHaveBeenCalledWith('bad');
		expect(error).toBeInstanceOf(UnauthorizedError);
		expect(error.message).toBe('Invalid token');
	});

	it('rejects a valid token whose email is not allowed', async () => {
		mockedVerify.mockResolvedValue({ email: 'random@gmail.com' });

		const { error } = await run({ authorization: 'Bearer good' });

		expect(error.message).toBe('Email not allowed');
	});

	it('rejects a valid token without an email', async () => {
		mockedVerify.mockResolvedValue({});

		const { error } = await run({ authorization: 'Bearer good' });

		expect(error.message).toBe('Email not allowed');
	});

	it('calls next() without an error and puts the decoded user on req.body.user', async () => {
		const decoded = { email: 'ober@hoevelootens.be', uid: 'u1' };
		mockedVerify.mockResolvedValue(decoded);

		const { next, req } = await run({ authorization: 'Bearer good' });

		expect(next).toHaveBeenCalledWith();
		expect(req.body.user).toEqual(decoded);
	});

	it('keeps existing body fields when adding the user', async () => {
		mockedVerify.mockResolvedValue({ email: 'ober@hoevelootens.be' });

		const { req } = await run({ authorization: 'Bearer good' }, { Name: 'Beer' });

		expect(req.body).toEqual({ Name: 'Beer', user: { email: 'ober@hoevelootens.be' } });
	});
});
