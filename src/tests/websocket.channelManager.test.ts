// src/tests/websocket.channelManager.test.ts
// Unit tests for the channel (broadcast) part of connectionManager, using fake sockets.

import connectionManager from '../websocket/connectionManager.js';

const OPEN = 1;
const CLOSED = 3;
const fakeSocket = (readyState = OPEN) => ({ OPEN, readyState, send: jest.fn() });

describe('connectionManager channels', () => {
	let sockets: ReturnType<typeof fakeSocket>[] = [];
	const make = (state = OPEN) => {
		const s = fakeSocket(state);
		sockets.push(s);
		return s;
	};

	afterEach(() => {
		sockets.forEach((s) => connectionManager.unsubscribeAll(s as any));
		sockets = [];
	});

	it('broadcast returns 0 for a channel nobody subscribed to', () => {
		expect(connectionManager.broadcast('orders', { a: 1 })).toBe(0);
	});

	it('sends the JSON payload to every open subscriber and returns how many got it', () => {
		const a = make();
		const b = make();
		connectionManager.subscribe('orders', a as any);
		connectionManager.subscribe('orders', b as any);

		expect(connectionManager.broadcast('orders', { type: 'x' })).toBe(2);
		expect(a.send).toHaveBeenCalledWith('{"type":"x"}');
		expect(b.send).toHaveBeenCalledWith('{"type":"x"}');
	});

	it('skips sockets that are no longer open', () => {
		const open = make();
		const closed = make(CLOSED);
		connectionManager.subscribe('orders', open as any);
		connectionManager.subscribe('orders', closed as any);

		expect(connectionManager.broadcast('orders', {})).toBe(1);
		expect(closed.send).not.toHaveBeenCalled();
	});

	it('only sends to the channel that was broadcast to', () => {
		const orders = make();
		const other = make();
		connectionManager.subscribe('orders', orders as any);
		connectionManager.subscribe('kitchen', other as any);

		connectionManager.broadcast('orders', {});

		expect(other.send).not.toHaveBeenCalled();
	});

	it('subscribing the same socket twice counts once', () => {
		const a = make();
		connectionManager.subscribe('orders', a as any);
		connectionManager.subscribe('orders', a as any);

		expect(connectionManager.subscriberCount('orders')).toBe(1);
	});

	it('unsubscribe removes one socket and is safe for unknown channels/sockets', () => {
		const a = make();
		const b = make();
		connectionManager.subscribe('orders', a as any);
		connectionManager.subscribe('orders', b as any);

		connectionManager.unsubscribe('orders', a as any);
		expect(connectionManager.subscriberCount('orders')).toBe(1);

		expect(() => connectionManager.unsubscribe('nope', a as any)).not.toThrow();
		expect(() => connectionManager.unsubscribe('orders', make() as any)).not.toThrow();
	});

	it('unsubscribeAll removes a socket from every channel', () => {
		const a = make();
		connectionManager.subscribe('orders', a as any);
		connectionManager.subscribe('kitchen', a as any);

		connectionManager.unsubscribeAll(a as any);

		expect(connectionManager.subscriberCount('orders')).toBe(0);
		expect(connectionManager.subscriberCount('kitchen')).toBe(0);
	});

	it('channels and one-to-one connections do not interfere', () => {
		const a = make();
		connectionManager.registerConnection('payment-1', a as any);

		expect(connectionManager.broadcast('orders', {})).toBe(0);
		expect(a.send).not.toHaveBeenCalled();
		connectionManager.removeConnection('payment-1');
	});
});
