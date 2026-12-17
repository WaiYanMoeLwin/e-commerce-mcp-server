import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const SearchItemInventoriesInputSchema = z.object({
    variantIds: z.array(ObjectIdSchema).min(1).max(100).describe('Variant _ids from getItemById; can be from different items'),
    branchId: ObjectIdSchema,
    zoneId: ObjectIdSchema,
});

const SearchItemInventoriesOutputSchema = z.object({
    data: z.array(z.object({
        itemId: z.string(),
        item: z.object({
            nameTh: z.string().nullish(),
            nameEn: z.string().nullish(),
        }).nullish(),
        variantId: z.string().nullish(),
        variantKey: z.string().nullish(),
        sku: z.string().nullish(),
        branchId: z.string(),
        zoneId: z.string(),
        qty: z.number(),
        reservedQty: z.number().nullish(),
    })),
});

const searchItemInventories = {
    name: 'searchItemInventories',
    title: 'Search Item Inventories',
    description: 'Get the stock of specific variants in one branch and zone. '
        + 'Variants with no stock record there are left out of the result. To see one item across all branches, use getItemById.',
    inputSchema: SearchItemInventoriesInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof SearchItemInventoriesInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams({
            variantIds: args.variantIds.join(','),
            branchId: args.branchId,
            zoneId: args.zoneId,
        });

        const response = await fetchBackendService('/inventory/search', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error searching inventories: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const { data } = SearchItemInventoriesOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { searchItemInventories };
