import { fetchBackendService } from '@/backend/client.js';
import { ConsignmentItemSchema } from '@/tools/consignment/consignment-schema.js';
import { z } from 'zod';

const GetConsignmentItemsInputSchema = z.object({
    search: z.string().optional().describe('Matches request number or item name'),
    status: z.array(z.enum([
        'DRAFT', 'AWAITING_APPROVE', 'AWAITING_SHIPMENT', 'AWAITING_RECEIVE', 'APPROVED', 'REJECTED', 'CANCELLED',
    ])).optional().describe('Return requests with any of these statuses'),
    partnerId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(['createdAt', 'updatedAt']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
});

const GetConsignmentItemsOutputSchema = z.object({
    items: z.array(ConsignmentItemSchema),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
    statusCount: z.array(z.object({
        status: z.string(),
        count: z.number(),
    })),
});

const getConsignmentItems = {
    name: 'getConsignmentItems',
    title: 'Get Consignment Items',
    description: 'Get a list of consignment requests (items partners ask the shop to sell) with pagination support. '
        + 'statusCount counts requests per status and ignores the search and status filters.',
    inputSchema: GetConsignmentItemsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetConsignmentItemsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/consignment-item', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching consignment items: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetConsignmentItemsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getConsignmentItems };
