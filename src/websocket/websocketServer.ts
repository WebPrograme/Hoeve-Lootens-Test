import type { Server as HttpServer } from 'http';
import { WebSocketServer } from 'ws';
import connectionManager from './connectionManager.js';
import { WS_CHANNELS, type TrackedSocket, type IncomingMessage, type WebSocketServerOptions, type WsChannel } from '../types/websocket.type.js';

const MAX_ID_LENGTH = 200;
const DEFAULT_HEARTBEAT_MS = 30_000;

const parseIncomingMessage = (raw: string): IncomingMessage | null => {
	try {
		const parsed = JSON.parse(raw);
		return typeof parsed === 'object' && parsed !== null ? parsed : null;
	} catch {
		return null;
	}
};

const isValidId = (id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_LENGTH;
const isValidChannel = (channel: unknown): channel is WsChannel => typeof channel === 'string' && (WS_CHANNELS as readonly string[]).includes(channel);

const send = (socket: TrackedSocket, payload: unknown) => {
	if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(payload));
};

// Second argument may be a path string (old signature) or an options object
export const setupWebSocketServer = (httpServer: HttpServer, pathOrOptions: string | WebSocketServerOptions = '/ws'): WebSocketServer => {
	const options: WebSocketServerOptions = typeof pathOrOptions === 'string' ? { path: pathOrOptions } : pathOrOptions;
	const path = options.path ?? '/ws';
	const authorizeChannel = options.authorizeChannel ?? (async () => false); // deny by default
	const heartbeatMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_MS;

	const wss = new WebSocketServer({ server: httpServer, path });

	const handleSubscribe = async (socket: TrackedSocket, message: IncomingMessage) => {
		if (!isValidChannel(message.channel)) {
			send(socket, { type: 'error', message: `Unknown channel. Valid channels: ${WS_CHANNELS.join(', ')}` });
			return;
		}

		let allowed = false;
		try {
			allowed = await authorizeChannel(message.channel, message.token);
		} catch {
			allowed = false;
		}

		if (!allowed) {
			send(socket, { type: 'error', channel: message.channel, message: 'Not authorized for this channel' });
			return;
		}

		connectionManager.subscribe(message.channel, socket);
		send(socket, { type: 'subscribed', channel: message.channel });
	};

	wss.on('connection', (socket: TrackedSocket) => {
		socket.isAlive = true;
		socket.on('pong', () => {
			socket.isAlive = true;
		});

		socket.on('message', (data) => {
			const message = parseIncomingMessage(data.toString());

			// Channel subscriptions (admin pages)
			if (message?.type === 'subscribe') {
				void handleSubscribe(socket, message);
				return;
			}
			if (message?.type === 'unsubscribe') {
				if (isValidChannel(message.channel)) connectionManager.unsubscribe(message.channel, socket);
				return;
			}

			// Default: one-to-one registration by id (Bancontact)
			if (!message || !isValidId(message.id)) {
				send(socket, { type: 'error', message: 'Expected a JSON message with a non-empty "id" field' });
				return;
			}

			if (socket.clientId && socket.clientId !== message.id) {
				connectionManager.removeConnection(socket.clientId, socket);
			}

			socket.clientId = message.id;
			connectionManager.registerConnection(message.id, socket);
		});

		const cleanup = () => {
			if (socket.clientId) {
				connectionManager.removeConnection(socket.clientId, socket);
			}
			connectionManager.unsubscribeAll(socket);
		};

		socket.on('close', cleanup);
		socket.on('error', cleanup);
	});

	// Heartbeat: terminate sockets that stopped answering pings (phone lost Wi-Fi, laptop closed, ...)
	const heartbeat = setInterval(() => {
		for (const client of wss.clients as Set<TrackedSocket>) {
			if (client.isAlive === false) {
				client.terminate();
				continue;
			}
			client.isAlive = false;
			client.ping();
		}
	}, heartbeatMs);
	heartbeat.unref();

	wss.on('close', () => clearInterval(heartbeat));
	httpServer.on('close', () => wss.close());

	return wss;
};
