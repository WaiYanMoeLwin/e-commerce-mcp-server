import { fetchBackendService } from '@/backend/client.js';
import { OrderSchema } from '@/tools/order/order-schema.js';
import { z } from 'zod';

// The backend applies only one of these per request and silently drops the others
const exclusiveFilters = ['orderNo', 'searchCustomer', 'searchTracking', 'method'] as const;

// The backend uses these as regular expressions without escaping them
const regexFilters = ['orderNo', 'searchCustomer', 'searchTracking'];

const GetOrderHistoryInputSchema = z.object({
    startDate: z.iso.date().optional().describe('First order date to include, YYYY-MM-DD'),
    endDate: z.iso.date().optional().describe('Last order date to include, YYYY-MM-DD'),
    branchId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    orderType: z.enum(['ONLINE', 'POS']).optional(),
    status: z.enum(['PENDING', 'PREPARING', 'SHIPPING', 'DELIVERED', 'COMPLETED', 'CANCELLED']).optional(),
    orderNo: z.string().optional(),
    searchCustomer: z.string().optional().describe('Customer name or phone number'),
    searchTracking: z.string().optional().describe('Shipping tracking number'),
    method: z.enum(['CASH', 'QR_PROMPTPAY', 'CREDIT_CARD', 'BANK_TRANSFER']).optional().describe('Payment method'),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(['orderDate', 'createdAt', 'orderNo', 'orderType', 'branch', 'paymentAmount', 'status']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
}).refine(
    (args) => exclusiveFilters.filter((key) => args[key] !== undefined).length <= 1,
    { message: `Use only one of: ${exclusiveFilters.join(', ')}` }
);

const GetOrderHistoryOutputSchema = z.object({
    // This route does not return the seller's name
    items: z.array(OrderSchema.omit({ seller: true })),
    totalItems: z.number(),
    totalSales: z.number(),
    page: z.number(),
    totalPages: z.number(),
});

const getOrderHistory = {
    name: 'getOrderHistory',
    title: 'Get Order History',
    description: 'Get a list of orders filtered by date, branch, type or status, with pagination support. '
        + 'Includes unpaid and cancelled orders. totalSales sums every matching order, so it also counts unpaid and cancelled ones unless status is set to COMPLETED. '
        + `Use only one of these filters per call: ${exclusiveFilters.join(', ')}.`,
    inputSchema: GetOrderHistoryInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetOrderHistoryInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                const text = String(value);
                searchParams.append(key, regexFilters.includes(key) ? text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : text);
            }
        }

        const response = await fetchBackendService('/order/history', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching order history: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetOrderHistoryOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getOrderHistory };
