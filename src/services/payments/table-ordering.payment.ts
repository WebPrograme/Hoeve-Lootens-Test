import ordersService from '../table-ordering/orders.service.js';
import orderEvents from '../../websocket/orderEvents.js';
import { ConflictError, NotFoundError } from '../../errors.js';
import { createQrTableOrderingSchema } from '../../validators/bancontact.validator.js';
import { OrderStatus, type Order, type OrderID } from '../../types/table-ordering.type.js';
import type { BancontactQrTableOrderingRequest, PaymentPurpose } from '../../types/bancontact.type.js';

export const tableOrderingPayment: PaymentPurpose<BancontactQrTableOrderingRequest> = {
	name: 'table-ordering',
	schema: createQrTableOrderingSchema,

	prepare: async ({ OrderID }) => {
		const order = await ordersService.getOrderById(OrderID);

		if (!order) {
			throw new NotFoundError(`Order with ID ${OrderID} not found`);
		}
		if (order.Status !== OrderStatus.Pending) {
			throw new ConflictError(`Order with ID ${OrderID} is already ${order.Status}`);
		}

		// The server decides the price, never the customer
		const amount = await ordersService.calculateOrderTotal(order);

		return {
			amount,
			reference: order.ID,
			description: `Tafel ${order.TableNumber} - ${order.ID}`,
			returnUrl: `https://www.hoevelootens.be/success/?orderid=${encodeURIComponent(order.ID)}&type=table-ordering`,
		};
	},

	onSucceeded: async (payment) => {
		const orderId = payment.reference as OrderID;
		const order = await ordersService.getOrderById(orderId);

		if (!order) {
			throw new NotFoundError(`Order with ID ${orderId} not found`);
		}

		// Already handled (e.g. Bancontact sent the callback twice): do nothing
		if (order.Status !== OrderStatus.Pending) {
			return { orderId, alreadyProcessed: true };
		}

		// Don't mark an order as paid when less was paid than it costs
		const expected = await ordersService.calculateOrderTotal(order);
		if (payment.amount < expected) {
			console.warn(`Payment ${payment.paymentId} for order ${orderId} paid ${payment.amount} cents, expected ${expected}`);
			return { orderId, amountMismatch: true };
		}

		const paidOrder: Order<OrderStatus.Paid> = { ...order, Status: OrderStatus.Paid, UpdatedAt: new Date().toISOString() };
		await ordersService.updateOrder(paidOrder);
		orderEvents.emitOrderPaid(paidOrder);

		return { orderId };
	},
};

export default tableOrderingPayment;
