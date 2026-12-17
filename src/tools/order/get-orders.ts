import { fetchBackendService } from '@/backend/client.js';
import { OrderSchema } from '@/tools/order/order-schema.js';
import { z } from 'zod';

// The route also declares branchId, orderType, paymentStatus, startDate and endDate,
// but the backend ignores or overrides them, so they are not offered here.
const GetOrdersInputSchema = z.object({
    search: z.string().optional().describe('Matches order number, item name, item SKU, customer name or phone number'),
    status: z.enum([
        'PENDING', 'PREPARING', 'SHIPPING', 'DELIVERED', 'COMPLETED', 'CANCELLED',
        'REPORTED', 'IN_PROGRESS', 'RESOLVED',
    ]).optional().describe('Order status, or issue status (REPORTED, IN_PROGRESS, RESOLVED)'),
    // Without a page size the backend returns every order
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(['createdAt', 'updatedAt']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
});

const GetOrdersOutputSchema = z.object({
    items: z.array(OrderSchema),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getOrders = {
    name: 'getOrders',
    title: 'Get Orders',
    description: 'Get a list of paid orders with pagination support. To filter by date or branch, use getOrderHistory.',
    inputSchema: GetOrdersInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetOrdersInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/order', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching orders: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetOrdersOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getOrders };
