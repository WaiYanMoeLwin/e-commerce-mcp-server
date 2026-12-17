import { fetchOrder, getOrderForWrite, orderSummary, postOrderWrite } from '@/tools/order/order-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

// Orders only move forward through these. CANCELLED is left out: cancelOrder must be used,
// because setting it through /order/status does not return the stock.
const STATUS_ORDER = ['PENDING', 'PREPARING', 'SHIPPING', 'DELIVERED', 'COMPLETED'] as const;

const UpdateOrderStatusInputSchema = z.object({
    orderId: z.string().regex(/^[a-f\d]{24}$/i).describe('The order _id from getOrders, not the orderNo'),
    status: z.enum(['PREPARING', 'SHIPPING', 'DELIVERED', 'COMPLETED']).optional()
        .describe('The new status. Must come after the current one: PENDING → PREPARING → SHIPPING → DELIVERED → COMPLETED. Leave out to only update shipping details.'),
    shippingMethod: z.string().min(1).optional().describe('Carrier or delivery method, e.g. Kerry, Flash, EMS'),
    shippingTrackingNumber: z.string().min(1).optional(),
    shippingDate: z.iso.date().optional().describe('Date the parcel was sent, YYYY-MM-DD'),
    expectedDeliveryStartDate: z.iso.date().optional().describe('YYYY-MM-DD'),
    expectedDeliveryEndDate: z.iso.date().optional().describe('YYYY-MM-DD'),
    deliveryDate: z.iso.date().optional().describe('Date the parcel was delivered, YYYY-MM-DD'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof UpdateOrderStatusInputSchema>;

function shippingChanges(args: Args) {
    const shipping: Record<string, string> = {};
    for (const key of ['shippingMethod', 'shippingTrackingNumber', 'shippingDate', 'expectedDeliveryStartDate', 'expectedDeliveryEndDate', 'deliveryDate'] as const) {
        if (args[key] !== undefined) shipping[key] = args[key];
    }
    return shipping;
}

const updateOrderStatus = {
    name: 'updateOrderStatus',
    title: 'Update Order Status',
    description: 'Move a paid order forward (PREPARING, SHIPPING, DELIVERED, COMPLETED) and/or set its shipping details such as the tracking number. '
        + 'Does not change stock. To cancel an order use cancelOrder; to approve or reject a payment slip use reviewOrderPayment. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: UpdateOrderStatusInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const shipping = shippingChanges(args);
        if (!args.status && Object.keys(shipping).length === 0) {
            return refusal('Nothing to change: give a new status or at least one shipping detail.');
        }

        const { order, error } = await getOrderForWrite(args.orderId, ctx);
        if (error) return error;

        const orderLabel = order.orderNo ?? order._id;
        if (order.status === 'CANCELLED' || order.status === 'COMPLETED') {
            return refusal(`Order ${orderLabel} is ${order.status} and can no longer be changed.`);
        }
        if (args.status) {
            const currentIndex = STATUS_ORDER.indexOf(order.status as typeof STATUS_ORDER[number]);
            if (currentIndex === -1) {
                return refusal(`Order ${orderLabel} has an unknown status ${order.status}; change it in the admin website instead.`);
            }
            if (STATUS_ORDER.indexOf(args.status) <= currentIndex) {
                return refusal(`Order ${orderLabel} is already ${order.status}; it can only move forward (${STATUS_ORDER.slice(currentIndex + 1).join(', ')}).`);
            }
            // Shipping an unpaid order would send out goods that were never paid for
            if (order.payment?.status !== 'PAID') {
                return refusal(`Order ${orderLabel} cannot move to ${args.status}: its payment is ${order.payment?.status ?? 'missing'}, not PAID. `
                    + (order.payment?.status === 'WAITING_APPROVE' ? 'Review the payment slip with reviewOrderPayment first.' : ''));
            }
        }

        const changes = {
            ...(args.status ? { status: { from: order.status, to: args.status } } : {}),
            ...(Object.keys(shipping).length ? { shipping: { from: order.shipping ?? {}, set: shipping } } : {}),
        };

        if (!args.confirm) {
            const parts = [
                args.status ? `move order ${orderLabel} from ${order.status} to ${args.status}` : null,
                Object.keys(shipping).length ? `set ${Object.keys(shipping).join(', ')} on order ${orderLabel}` : null,
            ].filter(Boolean);
            return confirmationPreview(`This will ${parts.join(' and ')}.`, { order: orderSummary(order), changes });
        }

        const data = {
            ...(args.status ? { status: args.status } : {}),
            ...(Object.keys(shipping).length ? { shipping } : {}),
        };
        const response = await postOrderWrite('/order/status', [{ orderId: args.orderId, data }], ctx);
        if (!response.ok) return backendError(`updating order ${orderLabel}`, response);

        // Read the order back so the reply reflects what was actually saved
        const updated = await fetchOrder(args.orderId, ctx);
        const result = {
            success: true,
            orderId: order._id,
            orderNo: order.orderNo,
            changes,
            ...(updated.order ? { status: updated.order.status, shipping: updated.order.shipping } : {}),
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
            structuredContent: result,
        };
    }
}

export { updateOrderStatus };
