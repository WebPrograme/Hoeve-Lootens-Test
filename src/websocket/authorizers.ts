import { auth } from '../configs/firebase.js';
import { checkEmail } from '../middleware/auth.js';
import type { ChannelAuthorizer } from '../types/websocket.type.js';

// Same rules as the isAuthenticated middleware: a valid Firebase ID token with an allowed email.
export const firebaseChannelAuthorizer: ChannelAuthorizer = async (channel, token) => {
	if (!token) return false;

	const decoded = await auth.verifyIdToken(token);

	switch (channel) {
		case 'orders':
			return checkEmail(decoded.email || '');
		default:
			return false;
	}
};
