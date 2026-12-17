import { fetchBackendService } from '@/backend/client.js';
import { PayoutDetailsSchema, SUMMARY_DESCRIPTION } from '@/tools/payout/payout-schema.js';
import { z } from 'zod';

const GetPayoutDetailsInputSchema = z.object({
    payoutId: z.string().regex(/^[a-f\d]{24}$/i).describe('The payout _id from getPayouts, not the code'),
});

const GetPayoutDetailsOutputSchema = z.object({
    data: PayoutDetailsSchema,
});

const getPayoutDetails = {
    name: 'getPayoutDetails',
    title: 'Get Payout Details',
    description: 'Get one payout, including the sold items it covers and who approved, rejected or cancelled it. '
        + `${SUMMARY_DESCRIPTION} To look up a payout code, search for it with getPayouts first.`,
    inputSchema: GetPayoutDetailsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetPayoutDetailsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const response = await fetchBackendService(`/payout/${args.payoutId}`, new URLSearchParams(), {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            // The backend responds with 500 rather than 404 when the payout does not exist
            return {
                content: [{ type: 'text', text: `Error fetching payout ${args.payoutId}: ${response.status} ${response.statusText}. The payout may not exist.` }],
                isError: true,
            };
        }

        const { data } = GetPayoutDetailsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getPayoutDetails };
