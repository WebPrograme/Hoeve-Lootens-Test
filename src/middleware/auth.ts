import { auth } from '../configs/firebase.js';
import { type Request, type Response, type NextFunction } from 'express';
import { UnauthorizedError } from '../errors.js';

// Check if email is allowed
const allowedEmails = ['yarne.gooris@gmail.com', 'yarne.gooris2@gmail.com', 'dekimpeemma@gmail.com'];

const checkEmail = (email: string): boolean => {
	return allowedEmails.includes(email) || email.endsWith('@hoevelootens.be');
};

// Get role from token
const getRole = async (token: string): Promise<string> => {
	const user = await auth.getUser(token);
	if (user) {
		return user.customClaims?.role || 'user';
	}
	return 'user';
};

// Middleware to check if the user is authenticated
export const isAuthenticated = async (req: Request, res: Response, next: NextFunction) => {
	const authHeader: string | undefined = req.headers.authorization;

	if (!authHeader || !authHeader.startsWith('Bearer ')) {
		return next(new UnauthorizedError('No token provided'));
	}

	const token = authHeader.split(' ')[1] as string;

	auth.verifyIdToken(token)
		.then(async (result) => {
			if (checkEmail(result.email || '')) {
				req.body ??= {};
				req.body.user = result;
				return next();
			} else {
				return next(new UnauthorizedError('Email not allowed'));
			}
		})
		.catch((error) => {
			return next(new UnauthorizedError('Invalid token'));
		});
};

export { checkEmail, getRole };
