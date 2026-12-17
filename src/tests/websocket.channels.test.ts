// Real http.Server + real ws clients, like websocket.server.test.ts, but for channel broadcasts.
import http from 'http';
import type { AddressInfo } from 'net';
import WebSocket from 'ws';
import { setupWebSocketServer } from '../websocket/websocketServer.js';
import connectionManager from '../websocket/connectionManager.js';
import orderEvents from '../websocket/orderEvents.js';

const waitFor = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const connectClient = (port: number): Promise<WebSocket> =>
	new Promise((resolve, reject) => {
		const client = new WebSocket(`ws://localhost:${port}/ws`);
		client.once('open', () => resolve(client));
		client.once('error', reject);
	});

const collectMessages = (client: WebSocket): any[] => {
	const received: any[] = [];
	client.on('message', (data) => received.push(JSON.parse(data.toString())));
	return received;
};

const order: any = {
	ID: 'abc-123',
	TableNumber: 4,
	Items: [{ MenuItemID: 'x-1', Quantity: 2 }],
	Status: 'Pending',
	CreatedAt: '2026-01-01T00:00:00.000Z',
	UpdatedAt: '2026-01-01T00:00:00.000Z',
};

describe('websocket channels', () => {
	let httpServer: http.Server;
	let port: number;

	beforeEach(async () => {
		httpServer = http.createServer();
		setupWebSocketServer(httpServer, {
			authorizeChannel: async (_channel, token) => token === 'good-token',
		});
		await new Promise<void>((resolve) => httpServer.listen(0, resolve));
		port = (httpServer.address() as AddressInfo).port;
	});

	afterEach(async () => {
		await new Promise<void>((resolve) => httpServer.close(() => resolve()));
	});

	it('confirms a subscription with a valid token', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		await waitFor(50);

		expect(received).toEqual([{ type: 'subscribed', channel: 'orders' }]);
		client.close();
	});

	it('rejects a subscription with a bad token and sends it nothing afterwards', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'bad' }));
		await waitFor(50);
		orderEvents.emitOrderCreated(order);
		await waitFor(50);

		expect(received).toEqual([{ type: 'error', channel: 'orders', message: 'Not authorized for this channel' }]);
		client.close();
	});

	it('rejects unknown channels', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'secrets', token: 'good-token' }));
		await waitFor(50);

		expect(received[0].type).toBe('error');
		client.close();
	});

	it('broadcasts order events to every subscribed waiter', async () => {
		const waiterA = await connectClient(port);
		const waiterB = await connectClient(port);
		const outsider = await connectClient(port);
		const a = collectMessages(waiterA);
		const b = collectMessages(waiterB);
		const o = collectMessages(outsider);

		waiterA.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		waiterB.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		await waitFor(50);

		expect(orderEvents.emitOrderCreated(order)).toBe(2);
		orderEvents.emitOrderUpdated({ ...order, Status: 'Started' });
		orderEvents.emitOrderDeleted(order.ID);
		await waitFor(50);

		const expected = [
			{ type: 'subscribed', channel: 'orders' },
			{ type: 'order.created', order },
			{ type: 'order.updated', order: { ...order, Status: 'Started' } },
			{ type: 'order.deleted', id: order.ID },
		];
		expect(a).toEqual(expected);
		expect(b).toEqual(expected);
		expect(o).toEqual([]);

		waiterA.close();
		waiterB.close();
		outsider.close();
	});

	it('removes a waiter from the channel when it disconnects', async () => {
		const client = await connectClient(port);
		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		await waitFor(50);
		expect(connectionManager.subscriberCount('orders')).toBe(1);

		client.close();
		await waitFor(50);
		expect(connectionManager.subscriberCount('orders')).toBe(0);
	});

	it('still supports the old one-to-one {id} registration on the same server', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ id: 'payment-x' }));
		await waitFor(50);
		connectionManager.sendToConnection('payment-x', { type: 'payment' });
		await waitFor(50);

		expect(received).toEqual([{ type: 'payment' }]);
		client.close();
	});
	it('stops sending to a waiter after it unsubscribes', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		await waitFor(50);
		client.send(JSON.stringify({ type: 'unsubscribe', channel: 'orders' }));
		await waitFor(50);
		orderEvents.emitOrderCreated(order);
		await waitFor(50);

		expect(received).toEqual([{ type: 'subscribed', channel: 'orders' }]);
		expect(connectionManager.subscriberCount('orders')).toBe(0);
		client.close();
	});

	it('ignores an unsubscribe for an unknown channel without replying', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'unsubscribe', channel: 'nope' }));
		await waitFor(50);

		expect(received).toEqual([]);
		client.close();
	});

	it('does not subscribe the same socket twice when it subscribes twice', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'good-token' }));
		await waitFor(50);
		orderEvents.emitOrderDeleted('abc-123');
		await waitFor(50);

		expect(received.filter((m) => m.type === 'order.deleted')).toHaveLength(1);
		client.close();
	});
});

describe('websocket server options', () => {
	const start = async (options?: any) => {
		const httpServer = http.createServer();
		setupWebSocketServer(httpServer, options);
		await new Promise<void>((resolve) => httpServer.listen(0, resolve));
		return { httpServer, port: (httpServer.address() as AddressInfo).port };
	};
	const stop = (httpServer: http.Server) => new Promise<void>((resolve) => httpServer.close(() => resolve()));

	it('denies every subscription when no authorizer is given', async () => {
		const { httpServer, port } = await start();
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'anything' }));
		await waitFor(50);

		expect(received).toEqual([{ type: 'error', channel: 'orders', message: 'Not authorized for this channel' }]);
		client.close();
		await stop(httpServer);
	});

	it('treats an authorizer that throws (e.g. expired token) as "not authorized"', async () => {
		const { httpServer, port } = await start({
			authorizeChannel: async () => {
				throw new Error('Firebase: token expired');
			},
		});
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 'old' }));
		await waitFor(50);

		expect(received).toEqual([{ type: 'error', channel: 'orders', message: 'Not authorized for this channel' }]);
		expect(connectionManager.subscriberCount('orders')).toBe(0);
		client.close();
		await stop(httpServer);
	});

	it('still accepts the old (httpServer, path) signature', async () => {
		const { httpServer, port } = await start('/custom');
		const client = await new Promise<WebSocket>((resolve, reject) => {
			const c = new WebSocket(`ws://localhost:${port}/custom`);
			c.once('open', () => resolve(c));
			c.once('error', reject);
		});

		expect(client.readyState).toBe(WebSocket.OPEN);
		client.close();
		await stop(httpServer);
	});

	it('terminates a client that stops answering pings, and removes it from its channels', async () => {
		const { httpServer, port } = await start({ heartbeatIntervalMs: 40, authorizeChannel: async () => true });
		// autoPong: false makes this client behave like a phone that silently dropped off the network
		const client = new WebSocket(`ws://localhost:${port}/ws`, { autoPong: false } as any);
		await new Promise((resolve) => client.once('open', resolve));
		const closed = new Promise((resolve) => client.once('close', resolve));

		client.send(JSON.stringify({ type: 'subscribe', channel: 'orders', token: 't' }));
		await waitFor(20);
		expect(connectionManager.subscriberCount('orders')).toBe(1);

		await closed; // closed by the server after two missed heartbeats
		await waitFor(20);
		expect(connectionManager.subscriberCount('orders')).toBe(0);
		await stop(httpServer);
	});

	it('keeps a client that answers pings connected', async () => {
		const { httpServer, port } = await start({ heartbeatIntervalMs: 40 });
		const client = await connectClient(port);

		await waitFor(200); // several heartbeats

		expect(client.readyState).toBe(WebSocket.OPEN);
		client.close();
		await stop(httpServer);
	});
});
