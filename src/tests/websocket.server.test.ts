// src/tests/websocket.server.test.ts
//
// These spin up a real http.Server and a real `ws` client for each test, rather than mocking
// the WebSocket machinery — the whole point of this module is the wiring between an actual
// socket's lifecycle events (message/close/error) and the connectionManager registry, which is
// hard to fake convincingly. Each test uses its own server on an ephemeral port (port 0) so
// tests can run in parallel without colliding.

import http from 'http';
import type { AddressInfo } from 'net';
import WebSocket from 'ws';
import { setupWebSocketServer } from '../websocket/websocketServer.js';
import connectionManager from '../websocket/connectionManager.js';

const waitFor = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const startServer = async () => {
	const httpServer = http.createServer();
	setupWebSocketServer(httpServer);
	await new Promise<void>((resolve) => httpServer.listen(0, resolve));
	const port = (httpServer.address() as AddressInfo).port;
	return { httpServer, port };
};

const connectClient = (port: number): Promise<WebSocket> =>
	new Promise((resolve, reject) => {
		const client = new WebSocket(`ws://localhost:${port}/ws`);
		client.once('open', () => resolve(client));
		client.once('error', reject);
	});

const collectMessages = (client: WebSocket): any[] => {
	const received: any[] = [];
	client.on('message', (data) => {
		received.push(JSON.parse(data.toString()));
	});
	return received;
};

describe('setupWebSocketServer', () => {
	let httpServer: http.Server;
	let port: number;

	beforeEach(async () => {
		({ httpServer, port } = await startServer());
	});

	afterEach(async () => {
		await new Promise<void>((resolve) => httpServer.close(() => resolve()));
	});

	it('registers a connection once the client sends {"id": ...}, so it becomes reachable via connectionManager', async () => {
		const client = await connectClient(port);

		client.send(JSON.stringify({ id: 'payment-1' }));
		await waitFor(50);

		expect(connectionManager.hasConnection('payment-1')).toBe(true);

		client.close();
	});

	it('delivers a message sent via connectionManager.sendToConnection straight to the matching client', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ id: 'payment-2' }));
		await waitFor(50);

		const sent = connectionManager.sendToConnection('payment-2', { type: 'payment', success: true });

		await waitFor(50);

		expect(sent).toBe(true);
		expect(received).toEqual([{ type: 'payment', success: true }]);

		client.close();
	});

	it('replies with an error message and does not register anything for a malformed (non-JSON) message', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send('this is not json');
		await waitFor(50);

		expect(received).toEqual([{ type: 'error', message: 'Expected a JSON message with a non-empty "id" field' }]);
		expect(connectionManager.sendToConnection('this is not json', {})).toBe(false);

		client.close();
	});

	it('replies with an error message for a JSON message missing a non-empty "id"', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ foo: 'bar' }));
		await waitFor(50);

		expect(received).toEqual([{ type: 'error', message: 'Expected a JSON message with a non-empty "id" field' }]);

		client.close();
	});

	it('rejects an empty-string id the same way as a missing one', async () => {
		const client = await connectClient(port);
		const received = collectMessages(client);

		client.send(JSON.stringify({ id: '' }));
		await waitFor(50);

		expect(received).toEqual([{ type: 'error', message: 'Expected a JSON message with a non-empty "id" field' }]);

		client.close();
	});

	it('removes the connection from the registry once the client disconnects', async () => {
		const client = await connectClient(port);

		client.send(JSON.stringify({ id: 'payment-3' }));
		await waitFor(50);
		expect(connectionManager.hasConnection('payment-3')).toBe(true);

		client.close();
		await waitFor(50);

		expect(connectionManager.hasConnection('payment-3')).toBe(false);
	});

	it('lets a client re-identify under a new ID, moving its registration rather than duplicating it', async () => {
		const client = await connectClient(port);

		client.send(JSON.stringify({ id: 'payment-old' }));
		await waitFor(50);
		expect(connectionManager.hasConnection('payment-old')).toBe(true);

		client.send(JSON.stringify({ id: 'payment-new' }));
		await waitFor(50);

		expect(connectionManager.hasConnection('payment-new')).toBe(true);
		expect(connectionManager.hasConnection('payment-old')).toBe(false);

		client.close();
	});

	it('keeps two different clients addressable independently', async () => {
		const clientA = await connectClient(port);
		const clientB = await connectClient(port);
		const receivedA = collectMessages(clientA);
		const receivedB = collectMessages(clientB);

		clientA.send(JSON.stringify({ id: 'client-a' }));
		clientB.send(JSON.stringify({ id: 'client-b' }));
		await waitFor(50);

		connectionManager.sendToConnection('client-b', { forClient: 'b' });
		await waitFor(50);

		expect(receivedA).toEqual([]);
		expect(receivedB).toEqual([{ forClient: 'b' }]);

		clientA.close();
		clientB.close();
	});
});
