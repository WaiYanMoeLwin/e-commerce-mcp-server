import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const GetItemMovementLogsInputSchema = z.object({
    itemId: ObjectIdSchema.describe('The item id from getItems'),
    variantId: ObjectIdSchema.optional(),
    type: z.enum([
        'create', 'delete', 'receive', 'issue', 'return', 'adjust', 'transfer', 'reserve', 'unreserve',
        'stock-in', 'stock-out', 'sell', 'transfer-from', 'transfer-to',
        'variant-update', 'variant-toggle-active', 'variant-archive', 'variant-unarchive',
    ]).optional(),
    startDate: z.iso.date().optional().describe('First date to include, YYYY-MM-DD'),
    endDate: z.iso.date().optional().describe('Last date to include, YYYY-MM-DD'),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    order: z.enum(['asc', 'desc']).optional().default('desc').describe('Sort direction by date'),
});

const LocationSchema = z.object({
    branch: z.object({ name: z.string().nullish() }).nullish(),
    zone: z.object({ name: z.string().nullish() }).nullish(),
});

// changeType is left out because the backend always records adjustments as increases
const MovementSchema = z.object({
    _id: z.string(),
    type: z.string(),
    variantId: z.string().nullish(),
    variantKey: z.string().nullish(),
    qty: z.number(),
    beforeQty: z.number(),
    afterQty: z.number(),
    from: LocationSchema,
    to: LocationSchema,
    orderId: z.string().nullish(),
    reason: z.string().nullish(),
    meta: z.object({
        changes: z.record(z.string(), z.object({
            old: z.unknown().optional(),
            new: z.unknown().optional(),
        })).nullish(),
    }).nullish(),
    createdBy: z.object({
        firstName: z.string().nullish(),
        lastName: z.string().nullish(),
    }).nullish(),
    createdAt: z.string(),
});

const GetItemMovementLogsOutputSchema = z.object({
    data: z.object({
        items: z.array(MovementSchema),
        totalItems: z.number(),
        page: z.number(),
        totalPages: z.number(),
        hasNext: z.boolean().optional(),
        hasPrevious: z.boolean().optional(),
    }),
});

const getItemMovementLogs = {
    name: 'getItemMovementLogs',
    title: 'Get Item Movement Logs',
    description: 'Get the stock movement history of an item (sales, transfers, stock in/out, variant changes) with pagination support. '
        + 'Compare beforeQty and afterQty to see how available stock changed. '
        + 'Online orders reduce it at reserve, not at sell. '
        + 'Transfers are always logged as 1 unit, whatever quantity was moved.',
    inputSchema: GetItemMovementLogsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetItemMovementLogsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const { itemId, ...filters } = args;
        // The backend ignores order unless sort is set
        const searchParams = new URLSearchParams({ id: itemId, sort: 'createdAt' });
        for (const [key, value] of Object.entries(filters)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/item/logs', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching movement logs for item ${itemId}: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const { data } = GetItemMovementLogsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getItemMovementLogs };
