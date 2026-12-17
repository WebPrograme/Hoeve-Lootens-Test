import type { WebSocket } from 'ws';

// ─── One-to-one connections (used by Bancontact: one payment ref → one socket) ───
const connections = new Map<string, WebSocket>();

const registerConnection = (id: string, socket: WebSocket): void => {
	connections.set(id, socket);
};

const removeConnection = (id: string, socket?: WebSocket): void => {
	if (socket && connections.get(id) !== socket) {
		return;
	}
	connections.delete(id);
};

const sendToConnection = (id: string, payload: unknown): boolean => {
	const socket = connections.get(id);

	if (!socket || socket.readyState !== socket.OPEN) {
		return false;
	}

	socket.send(JSON.stringify(payload));
	return true;
};

const hasConnection = (id: string): boolean => {
	const socket = connections.get(id);
	return !!socket && socket.readyState === socket.OPEN;
};

// ─── Channels (one-to-many: e.g. every waiter on the admin page listens to "orders") ───
const channels = new Map<string, Set<WebSocket>>();

const subscribe = (channel: string, socket: WebSocket): void => {
	let members = channels.get(channel);
	if (!members) {
		members = new Set();
		channels.set(channel, members);
	}
	members.add(socket);
};

const unsubscribe = (channel: string, socket: WebSocket): void => {
	const members = channels.get(channel);
	if (!members) return;
	members.delete(socket);
	if (members.size === 0) channels.delete(channel);
};

// Remove a socket from every channel (call this when it closes)
const unsubscribeAll = (socket: WebSocket): void => {
	for (const channel of [...channels.keys()]) {
		unsubscribe(channel, socket);
	}
};

// Send a payload to every open socket in a channel. Returns how many received it.
const broadcast = (channel: string, payload: unknown): number => {
	const members = channels.get(channel);
	if (!members) return 0;

	const message = JSON.stringify(payload);
	let sent = 0;
	for (const socket of members) {
		if (socket.readyState === socket.OPEN) {
			socket.send(message);
			sent++;
		}
	}
	return sent;
};

const subscriberCount = (channel: string): number => channels.get(channel)?.size ?? 0;

export default {
	registerConnection,
	removeConnection,
	sendToConnection,
	hasConnection,
	subscribe,
	unsubscribe,
	unsubscribeAll,
	broadcast,
	subscriberCount,
};
