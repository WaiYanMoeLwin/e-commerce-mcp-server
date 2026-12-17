import { fetchOrder, getOrderForWrite, orderSummary, postOrderWrite } from '@/tools/order/order-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const ReviewOrderPaymentInputSchema = z.object({
    orderId: z.string().regex(/^[a-f\d]{24}$/i).describe('The order _id from getOrders, not the orderNo'),
    decision: z.enum(['APPROVE', 'REJECT']),
    rejectTopic: z.string().min(1).optional().describe('Required to reject: short reason the customer sees, e.g. "Amount does not match"'),
    rejectDescription: z.string().min(1).optional().describe('Required to reject: what the customer should do next'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof ReviewOrderPaymentInputSchema>;

const reviewOrderPayment = {
    name: 'reviewOrderPayment',
    title: 'Review Order Payment',
    description: 'Approve or reject the payment slip a customer uploaded for an order whose payment is WAITING_APPROVE. '
        + 'Approving marks it PAID and takes the items out of stock. Rejecting sends the customer a LINE message with the reason so they can pay again. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: ReviewOrderPaymentInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        if (args.decision === 'REJECT' && (!args.rejectTopic || !args.rejectDescription)) {
            return refusal('To reject a payment, give both rejectTopic and rejectDescription; the customer is sent them.');
        }

        const { order, error } = await getOrderForWrite(args.orderId, ctx);
        if (error) return error;

        const orderLabel = order.orderNo ?? order._id;
        if (order.status === 'CANCELLED') {
            return refusal(`Order ${orderLabel} is cancelled; its payment cannot be reviewed.`);
        }
        // The backend does not check this: approving twice would take the stock out twice
        if (order.payment?.status !== 'WAITING_APPROVE') {
            return refusal(`The payment for order ${orderLabel} is ${order.payment?.status ?? 'missing'}, not WAITING_APPROVE, so there is no slip to review.`);
        }

        const approve = args.decision === 'APPROVE';
        const status = approve ? 'PAID' : 'REJECTED';

        if (!args.confirm) {
            return confirmationPreview(approve
                ? `This will approve the payment for order ${orderLabel} (${order.payment?.amount ?? order.summary?.totalNetPrice} by ${order.payment?.method}), mark it PAID and take the items out of stock.`
                : `This will reject the payment for order ${orderLabel} and send the customer${order.shippingAddress?.name ? ` (${order.shippingAddress.name})` : ''} a LINE message with the reason.`,
                {
                    order: orderSummary(order),
                    paymentStatus: { from: order.payment?.status, to: status },
                    ...(approve ? {} : { rejectTopic: args.rejectTopic, rejectDescription: args.rejectDescription }),
                });
        }

        const response = await postOrderWrite('/order/paymentStatus', [{
            orderId: args.orderId,
            data: approve
                ? { status }
                : { status, topic: args.rejectTopic, description: args.rejectDescription },
        }], ctx);
        if (!response.ok) return backendError(`updating the payment for order ${orderLabel}`, response);

        const updated = await fetchOrder(args.orderId, ctx);
        const result = {
            success: true,
            orderId: order._id,
            orderNo: order.orderNo,
            paymentStatus: updated.order?.payment?.status ?? status,
            orderStatus: updated.order?.status ?? order.status,
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
            structuredContent: result,
        };
    }
}

export { reviewOrderPayment };
