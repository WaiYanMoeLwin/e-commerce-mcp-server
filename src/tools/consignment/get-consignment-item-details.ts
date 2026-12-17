import { fetchBackendService } from '@/backend/client.js';
import { ConsignmentItemDetailsSchema } from '@/tools/consignment/consignment-schema.js';
import { z } from 'zod';

const GetConsignmentItemDetailsInputSchema = z.object({
    consignmentItemId: z.string().regex(/^[a-f\d]{24}$/i).describe('The _id from getConsignmentItems, not the requestNo'),
});

const GetConsignmentItemDetailsOutputSchema = z.object({
    data: ConsignmentItemDetailsSchema,
});

const getConsignmentItemDetails = {
    name: 'getConsignmentItemDetails',
    title: 'Get Consignment Item Details',
    description: 'Get one consignment request, including its variants and quantities, shipping, and who approved, rejected or cancelled it. '
        + 'To look up a request number, search for it with getConsignmentItems first.',
    inputSchema: GetConsignmentItemDetailsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetConsignmentItemDetailsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const response = await fetchBackendService(`/consignment-item/${args.consignmentItemId}`, new URLSearchParams(), {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching consignment item ${args.consignmentItemId}: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const { data } = GetConsignmentItemDetailsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getConsignmentItemDetails };
