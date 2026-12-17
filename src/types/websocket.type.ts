import type { WebSocket } from 'ws';

export type TrackedSocket = WebSocket & { clientId?: string; isAlive?: boolean };

export interface IncomingMessage {
	type?: string;
	id?: string;
	channel?: string;
	token?: string;
}

// Channels clients may subscribe to
export const WS_CHANNELS = ['orders'] as const;
export type WsChannel = (typeof WS_CHANNELS)[number];

// Decides whether a token may subscribe to a channel. Injected so tests don't need Firebase.
export type ChannelAuthorizer = (channel: WsChannel, token: string | undefined) => Promise<boolean>;

export interface WebSocketServerOptions {
	path?: string;
	authorizeChannel?: ChannelAuthorizer;
	heartbeatIntervalMs?: number;
}
