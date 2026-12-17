import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

// The backend silently ignores malformed IDs and returns unfiltered results
const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const GetItemsInputSchema = z.object({
    search: z.string().optional().describe('Matches item name, SKU, variant name or barcode'),
    sku: z.string().optional().describe('Exact item SKU'),
    categoryId: ObjectIdSchema.optional(),
    itemSubCategoryId: ObjectIdSchema.optional(),
    partnerId: ObjectIdSchema.optional(),
    itemFrom: z.enum(['OWN', 'FROM_PARTNER']).optional(),
    isActive: z.boolean().optional(),
    isSold: z.boolean().optional().describe('true for out-of-stock items, false for items in stock'),
    branchId: ObjectIdSchema.optional(),
    zoneId: ObjectIdSchema.optional(),
    minQty: z.number().optional(),
    maxQty: z.number().optional(),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(['name', 'createdAt', 'updatedAt', 'sku', 'stockCount', 'price', 'cost', 'variantCount']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    lang: z.enum(['th', 'en']).optional(),
});

const ItemSchema = z.object({
    id: z.string(),
    name: z.string(),
    sku: z.string().nullish(),
    itemFrom: z.string().nullish(),
    partnerId: z.string().nullish(),
    isActive: z.boolean().nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
    cost: z.number().nullish(),
    initPrice: z.number().nullish(),
    category: z.object({
        id: z.string(),
        name: z.string().nullish(),
        nameTh: z.string().nullish(),
        nameEn: z.string().nullish(),
    }).nullish(),
    itemSubCategoryId: z.string().nullish(),
    itemSubCategory: z.object({ name: z.string().nullish() }).nullish(),
    variantCount: z.number(),
    priceRange: z.object({
        min: z.number().nullish(),
        max: z.number().nullish(),
    }),
    inventories: z.array(z.object({
        branchId: z.string(),
        zoneId: z.string(),
        qty: z.number(),
    })),
    stockCount: z.number(),
});

const GetItemsOutputSchema = z.object({
    items: z.array(ItemSchema),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getItems = {
    name: 'getItems',
    title: 'Get Items',
    description: 'Get a list of items with pagination support',
    inputSchema: GetItemsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetItemsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        // The stock, branch and zone filters only work when stock is requested
        const searchParams = new URLSearchParams({ isGetStock: 'true' });
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/item', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching items: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetItemsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getItems };
