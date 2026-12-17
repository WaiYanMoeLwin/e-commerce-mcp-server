import { fetchBackendService } from '@/backend/client.js';
import { fetchProfile } from '@/backend/profile.js';
import { OrderDetailsSchema } from '@/tools/order/order-schema.js';
import { backendError, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

export type OrderDetails = z.infer<typeof OrderDetailsSchema>;

// The backend's order write routes accept any logged-in account, so the order write tools
// check the staff role here. Partners only sell through the shop and must not change orders.
const ORDER_WRITE_ROLES = ['PRIMARY_ADMIN', 'ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF'];
// These roles can only change orders of their own branch, as in the backend's order history
const BRANCH_SCOPED_ROLES = ['MANAGER', 'STAFF'];

const OrderResponseSchema = z.object({
    data: OrderDetailsSchema,
});

type Result = { order: OrderDetails; error?: never } | { order?: never; error: ReturnType<typeof refusal> };

export async function fetchOrder(orderId: string, ctx: any): Promise<Result> {
    const response = await fetchBackendService(`/order/${orderId}`, new URLSearchParams(), { method: 'GET' }, ctx);
    if (!response.ok) {
        // The backend responds with 500 rather than 404 when the order does not exist
        return { error: refusal(`Error fetching order ${orderId}: ${response.status} ${response.statusText}. The order may not exist.`) };
    }
    const { data: order } = OrderResponseSchema.parse(await response.json());
    return { order };
}

// Loads the order and checks that the current user may change it
export async function getOrderForWrite(orderId: string, ctx: any): Promise<Result> {
    const [{ profile, response }, result] = await Promise.all([
        fetchProfile(ctx),
        fetchOrder(orderId, ctx),
    ]);

    if (!profile) {
        return { error: await backendError('checking your account', response) };
    }
    if (profile.isActive === false || !ORDER_WRITE_ROLES.includes(profile.role)) {
        return { error: refusal(`Your account (${profile.role}) is not allowed to change orders.`) };
    }

    if (result.error) return result;
    const { order } = result;

    if (BRANCH_SCOPED_ROLES.includes(profile.role) && (!profile.branchId || order.branchId !== profile.branchId)) {
        return { error: refusal(`Order ${order.orderNo ?? orderId} belongs to another branch. Your account (${profile.role}) can only change orders of its own branch.`) };
    }

    return { order };
}

// What the preview shows about the order being changed
export function orderSummary(order: OrderDetails) {
    return {
        orderId: order._id,
        orderNo: order.orderNo,
        orderType: order.orderType,
        branch: order.branch?.name,
        customer: order.shippingAddress?.name,
        status: order.status,
        payment: {
            method: order.payment?.method,
            status: order.payment?.status,
            amount: order.payment?.amount,
        },
        total: order.summary?.totalNetPrice,
        items: order.items?.map(item => ({
            name: item.name,
            variant: item.variantLabelEn ?? item.variantLabelTh,
            sku: item.sku,
            qty: item.qty,
        })),
        shipping: order.shipping,
    };
}

export async function postOrderWrite(path: string, body: unknown, ctx: any) {
    return fetchBackendService(path, new URLSearchParams(), {
        method: 'POST',
        body: JSON.stringify(body),
    }, ctx);
}
