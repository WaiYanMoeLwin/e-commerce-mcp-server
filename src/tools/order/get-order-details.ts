import { fetchBackendService } from '@/backend/client.js';
import { OrderDetailsSchema } from '@/tools/order/order-schema.js';
import { z } from 'zod';

const GetOrderDetailsInputSchema = z.object({
    orderId: z.string().regex(/^[a-f\d]{24}$/i).describe('The order _id from getOrders, not the orderNo'),
});

const GetOrderDetailsOutputSchema = z.object({
    data: OrderDetailsSchema,
});

const getOrderDetails = {
    name: 'getOrderDetails',
    title: 'Get Order Details',
    description: 'Get order details by order ID, including shipping, payment and status history. To look up an order number, search for it with getOrders first.',
    inputSchema: GetOrderDetailsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetOrderDetailsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const response = await fetchBackendService(`/order/${args.orderId}`, new URLSearchParams(), {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            // The backend responds with 500 rather than 404 when the order does not exist
            return {
                content: [{ type: 'text', text: `Error fetching order ${args.orderId}: ${response.status} ${response.statusText}. The order may not exist.` }],
                isError: true,
            };
        }

        const { data } = GetOrderDetailsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getOrderDetails };
