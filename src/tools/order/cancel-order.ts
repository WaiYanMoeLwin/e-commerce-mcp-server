import { fetchOrder, getOrderForWrite, orderSummary, postOrderWrite, type OrderDetails } from '@/tools/order/order-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const CancelOrderInputSchema = z.object({
    orderId: z.string().regex(/^[a-f\d]{24}$/i).describe('The order _id from getOrders, not the orderNo'),
    cancelTopic: z.string().min(1).describe('Short reason for cancelling, e.g. "Customer request" or "Out of stock"'),
    cancelDescription: z.string().min(1).optional().describe('More detail about why the order is cancelled'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof CancelOrderInputSchema>;

// Mirrors the backend's cancelOrder: transfer and card payments that were never approved
// only held a reservation, everything else had already left stock
function stockEffect(order: OrderDetails) {
    const method = order.payment?.method;
    const onlyReserved = (method === 'BANK_TRANSFER' || method === 'CREDIT_CARD') && order.payment?.status !== 'PAID';
    return onlyReserved
        ? 'The stock reserved for this order is released.'
        : 'The items are put back into stock at the order\'s branch and zone.';
}

const cancelOrder = {
    name: 'cancelOrder',
    title: 'Cancel Order',
    description: 'Cancel one order and put its items back into stock (or release the stock reserved for it). '
        + 'Payments are not refunded automatically. Cannot be undone. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: CancelOrderInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const { order, error } = await getOrderForWrite(args.orderId, ctx);
        if (error) return error;

        const orderLabel = order.orderNo ?? order._id;
        if (order.status === 'CANCELLED') {
            return refusal(`Order ${orderLabel} is already cancelled.`);
        }

        const warnings = [
            stockEffect(order),
            'This cannot be undone.',
            ...(order.payment?.status === 'PAID'
                ? [`The customer paid ${order.payment.amount ?? order.summary?.totalNetPrice ?? ''} by ${order.payment.method}; it is not refunded automatically.`]
                : []),
            ...(['SHIPPING', 'DELIVERED', 'COMPLETED'].includes(order.status)
                ? [`The order is already ${order.status}; make sure the goods actually come back before cancelling.`]
                : []),
        ];

        if (!args.confirm) {
            return confirmationPreview(`This will cancel order ${orderLabel} (currently ${order.status}).`, {
                order: orderSummary(order),
                cancelTopic: args.cancelTopic,
                cancelDescription: args.cancelDescription,
                warnings,
            });
        }

        const response = await postOrderWrite('/order/cancel', {
            ids: [args.orderId],
            cancelTopic: args.cancelTopic,
            ...(args.cancelDescription ? { cancelDescription: args.cancelDescription } : {}),
        }, ctx);
        if (!response.ok) return backendError(`cancelling order ${orderLabel}`, response);

        const updated = await fetchOrder(args.orderId, ctx);
        const result = {
            success: true,
            orderId: order._id,
            orderNo: order.orderNo,
            previousStatus: order.status,
            status: updated.order?.status ?? 'CANCELLED',
            stockEffect: stockEffect(order),
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
            structuredContent: result,
        };
    }
}

export { cancelOrder };
