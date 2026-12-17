import connectionManager from './connectionManager.js';
import type { Order, OrderStatus, OrderID } from '../types/table-ordering.type.js';

// Events pushed to everyone subscribed to the "orders" channel
export type OrderEvent =
	| { type: 'order.created'; order: Order<OrderStatus> }
	| { type: 'order.updated'; order: Order<OrderStatus> }
	| { type: 'order.deleted'; id: OrderID }
	| { type: 'order.paid'; order: Order<OrderStatus.Paid> };

const emit = (event: OrderEvent): number => connectionManager.broadcast('orders', event);

export const emitOrderCreated = (order: Order<OrderStatus>) => emit({ type: 'order.created', order });
export const emitOrderUpdated = (order: Order<OrderStatus>) => emit({ type: 'order.updated', order });
export const emitOrderDeleted = (id: OrderID) => emit({ type: 'order.deleted', id });
export const emitOrderPaid = (order: Order<OrderStatus.Paid>) => emit({ type: 'order.paid', order });

export default { emitOrderCreated, emitOrderUpdated, emitOrderDeleted, emitOrderPaid };
