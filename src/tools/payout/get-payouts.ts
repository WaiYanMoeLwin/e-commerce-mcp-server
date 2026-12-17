import { fetchBackendService } from '@/backend/client.js';
import { PayoutSchema, SUMMARY_DESCRIPTION } from '@/tools/payout/payout-schema.js';
import { z } from 'zod';

const GetPayoutsInputSchema = z.object({
    search: z.string().optional().describe('Matches payout code or partner name'),
    status: z.array(z.enum(['AWAITING_APPROVE', 'APPROVED', 'REJECTED', 'CANCELLED'])).optional()
        .describe('Return payouts with any of these statuses'),
    partnerId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    orderNo: z.string().optional().describe('Return payouts that include this order'),
    payoutPeriodDateStart: z.iso.date().optional().describe('First payout period date to include, YYYY-MM-DD'),
    payoutPeriodDateEnd: z.iso.date().optional().describe('Last payout period date to include, YYYY-MM-DD'),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    order: z.enum(['asc', 'desc']).optional().describe('Sort direction by creation date'),
});

const GetPayoutsOutputSchema = z.object({
    items: z.array(PayoutSchema),
    totalItems: z.number(),
    totalPayout: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getPayouts = {
    name: 'getPayouts',
    title: 'Get Payouts',
    description: 'Get a list of payouts to partners with pagination support. '
        + `${SUMMARY_DESCRIPTION} `
        + 'totalPayout is the total of approved payouts only, whatever the status filter. For amounts not yet in a payout, use getPendingPayouts.',
    inputSchema: GetPayoutsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetPayoutsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/payout/list', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching payouts: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetPayoutsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getPayouts };
