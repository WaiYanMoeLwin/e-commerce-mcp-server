import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const GetItemByIdInputSchema = z.object({
    itemId: ObjectIdSchema.describe('The item id from getItems'),
    variantId: ObjectIdSchema.optional().describe('Only return stock for this variant'),
    variantKey: z.string().optional().describe('Only return stock for this variant key'),
    branchId: ObjectIdSchema.optional().describe('Only return stock in this branch'),
    zoneId: ObjectIdSchema.optional().describe('Only return stock in this zone'),
});

const CategorySchema = z.object({
    _id: z.string(),
    nameTh: z.string().nullish(),
    nameEn: z.string().nullish(),
});

// stockBranches is left out because the backend counts deleted inventory in it
const ItemDetailsSchema = z.object({
    _id: z.string(),
    nameTh: z.string().nullish(),
    nameEn: z.string().nullish(),
    descriptionTh: z.string().nullish(),
    descriptionEn: z.string().nullish(),
    sku: z.string().nullish(),
    itemFrom: z.string().nullish(),
    partner: z.object({
        id: z.string(),
        partnerName: z.string().nullish(),
        contactName: z.string().nullish(),
    }).nullish(),
    isActive: z.boolean().nullish(),
    cost: z.number().nullish(),
    initPrice: z.number().nullish(),
    tags: z.array(z.string()).nullish(),
    coverUrl: z.string().nullish(),
    itemCategory: CategorySchema.nullish(),
    itemSubCategory: CategorySchema.nullish(),
    variantAxes: z.array(z.object({
        nameTh: z.string().nullish(),
        nameEn: z.string().nullish(),
    })).nullish(),
    variants: z.array(z.object({
        _id: z.string(),
        axis1Th: z.string().nullish(),
        axis1En: z.string().nullish(),
        axis2Th: z.string().nullish(),
        axis2En: z.string().nullish(),
        sku: z.string().nullish(),
        barcode: z.string().nullish(),
        price: z.number().nullish(),
        cost: z.number().nullish(),
        isActive: z.boolean().nullish(),
    })).nullish(),
    inventories: z.array(z.object({
        variantId: z.string().nullish(),
        variantKey: z.string().nullish(),
        branchId: z.string(),
        branch: z.object({ name: z.string().nullish() }).nullish(),
        zoneId: z.string().nullish(),
        zone: z.object({ name: z.string().nullish() }).nullish(),
        qty: z.number(),
        reservedQty: z.number().nullish(),
    })),
});

const GetItemByIdOutputSchema = z.object({
    data: ItemDetailsSchema,
});

const getItemById = {
    name: 'getItemById',
    title: 'Get Item By ID',
    description: 'Get item details by item ID, including variants and stock per branch',
    inputSchema: GetItemByIdInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetItemByIdInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const { itemId, ...filters } = args;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(filters)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService(`/item/${itemId}`, searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching item ${itemId}: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const { data } = GetItemByIdOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getItemById };
