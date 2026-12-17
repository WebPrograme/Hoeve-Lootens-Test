// src/tests/websocket.connectionManager.test.ts

import connectionManager from '../websocket/connectionManager.js';

// A minimal fake that mimics just the bits of a `ws` WebSocket that connectionManager touches:
// `readyState`, the `OPEN` constant, and `send`. Using a real `ws.WebSocket` would require an
// actual live connection; this is a pure in-memory registry, so a fake is both simpler and more
// precise about what connectionManager actually depends on.
const OPEN = 1;
const CLOSED = 3;

const fakeSocket = (readyState: number = OPEN) => ({
	readyState,
	OPEN,
	send: jest.fn(),
});

describe('connectionManager', () => {
	describe('registerConnection / hasConnection', () => {
		it('reports a connection as present once registered', () => {
			const socket = fakeSocket();
			connectionManager.registerConnection('conn-1', socket as any);

			expect(connectionManager.hasConnection('conn-1')).toBe(true);
		});

		it('reports no connection for an ID that was never registered', () => {
			expect(connectionManager.hasConnection('never-registered')).toBe(false);
		});

		it('treats a registered-but-closed socket as not "having" a connection', () => {
			const socket = fakeSocket(CLOSED);
			connectionManager.registerConnection('conn-closed', socket as any);

			expect(connectionManager.hasConnection('conn-closed')).toBe(false);
		});

		it('replaces an existing entry when a new connection registers under the same ID', () => {
			const first = fakeSocket();
			const second = fakeSocket();
			connectionManager.registerConnection('conn-2', first as any);
			connectionManager.registerConnection('conn-2', second as any);

			connectionManager.sendToConnection('conn-2', { hello: 'world' });

			expect(second.send).toHaveBeenCalledTimes(1);
			expect(first.send).not.toHaveBeenCalled();
		});
	});

	describe('sendToConnection', () => {
		it('sends a JSON-stringified payload and returns true when the connection is open', () => {
			const socket = fakeSocket();
			connectionManager.registerConnection('conn-3', socket as any);

			const result = connectionManager.sendToConnection('conn-3', { type: 'payment', success: true });

			expect(result).toBe(true);
			expect(socket.send).toHaveBeenCalledWith(JSON.stringify({ type: 'payment', success: true }));
		});

		it('returns false and does not call send when no connection is registered for the ID', () => {
			const result = connectionManager.sendToConnection('does-not-exist', { foo: 'bar' });

			expect(result).toBe(false);
		});

		it('returns false and does not call send when the registered socket is not OPEN', () => {
			const socket = fakeSocket(CLOSED);
			connectionManager.registerConnection('conn-4', socket as any);

			const result = connectionManager.sendToConnection('conn-4', { foo: 'bar' });

			expect(result).toBe(false);
			expect(socket.send).not.toHaveBeenCalled();
		});
	});

	describe('removeConnection', () => {
		it('removes a registered connection', () => {
			const socket = fakeSocket();
			connectionManager.registerConnection('conn-5', socket as any);

			connectionManager.removeConnection('conn-5');

			expect(connectionManager.hasConnection('conn-5')).toBe(false);
		});

		it('is a no-op when called for an ID that was never registered', () => {
			expect(() => connectionManager.removeConnection('never-registered-either')).not.toThrow();
		});

		// This guard matters for the real close-handler use case: if a client reconnects and
		// re-registers under the same ID before the old socket's `close` event fires, the stale
		// `close` handler must not evict the NEW connection.
		it('does not remove the entry if a different socket now owns that ID (stale close guard)', () => {
			const original = fakeSocket();
			const replacement = fakeSocket();
			connectionManager.registerConnection('conn-6', original as any);
			connectionManager.registerConnection('conn-6', replacement as any);

			// Simulate the original socket's belated close event trying to clean up its old ID
			connectionManager.removeConnection('conn-6', original as any);

			expect(connectionManager.hasConnection('conn-6')).toBe(true);
			expect(connectionManager.sendToConnection('conn-6', {})).toBe(true);
			expect(replacement.send).toHaveBeenCalledTimes(1);
		});

		it('does remove the entry when the socket passed in matches the one currently registered', () => {
			const socket = fakeSocket();
			connectionManager.registerConnection('conn-7', socket as any);

			connectionManager.removeConnection('conn-7', socket as any);

			expect(connectionManager.hasConnection('conn-7')).toBe(false);
		});
	});
});
