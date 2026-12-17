import { fetchBackendService } from '@/backend/client.js';
import { PartnerSchema, PayoutOrderItemSchema, PayoutSummarySchema, SUMMARY_DESCRIPTION } from '@/tools/payout/payout-schema.js';
import { z } from 'zod';

const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const GetPendingPayoutsInputSchema = z.object({
    search: z.string().optional().describe('Matches partner name, order number, item name or SKU'),
    status: z.enum(['PENDING', 'PREPARING', 'SHIPPING', 'DELIVERED', 'COMPLETED']).optional()
        .describe('Order status. Use COMPLETED for items from finished orders only.'),
    partnerId: ObjectIdSchema.optional(),
    branchId: ObjectIdSchema.optional(),
    orderDateStart: z.iso.date().optional().describe('First order date to include, YYYY-MM-DD'),
    orderDateEnd: z.iso.date().optional().describe('Last order date to include, YYYY-MM-DD'),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20).describe('Partners per page'),
    itemLimit: z.number().int().min(1).max(200).optional().default(20)
        .describe('Maximum sold items to return per partner. itemCount and summary always cover all of them.'),
});

const GetPendingPayoutsOutputSchema = z.object({
    items: z.array(z.object({
        partnerId: z.string(),
        partner: PartnerSchema,
        summary: PayoutSummarySchema,
        items: z.array(PayoutOrderItemSchema.extend({
            status: z.string().nullish(),
            payment: z.object({ status: z.string().nullish() }).nullish(),
        })),
    })),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getPendingPayouts = {
    name: 'getPendingPayouts',
    title: 'Get Pending Payouts',
    description: 'Get sold partner items that are not in a payout yet, grouped by partner, with pagination support. '
        + `${SUMMARY_DESCRIPTION} `
        + 'Includes items from unpaid and unfinished orders unless status is set to COMPLETED.',
    inputSchema: GetPendingPayoutsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetPendingPayoutsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const { itemLimit, ...filters } = args;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(filters)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/payout/pending/list', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching pending payouts: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const result = GetPendingPayoutsOutputSchema.parse(await response.json());
        const data = {
            ...result,
            items: result.items.map((group) => ({
                ...group,
                itemCount: group.items.length,
                items: group.items.slice(0, itemLimit),
            })),
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getPendingPayouts };
