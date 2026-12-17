import { fetchBackendService } from '@/backend/client.js';
import { ObjectIdSchema } from '@/tools/report/fetch-report.js';
import { z } from 'zod';

const GetVariantItemReportInputSchema = z.object({
    search: z.string().optional().describe('Matches item name, SKU, variant name or barcode'),
    categoryId: ObjectIdSchema.optional(),
    itemSubCategoryId: ObjectIdSchema.optional(),
    partnerId: ObjectIdSchema.optional(),
    branchId: ObjectIdSchema.optional(),
    zoneId: ObjectIdSchema.optional(),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(['name', 'sku', 'stockCount', 'cost', 'createdAt', 'updatedAt']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    lang: z.enum(['th', 'en']).optional(),
});

const GetVariantItemReportOutputSchema = z.object({
    items: z.array(z.object({
        id: z.string(),
        name: z.string(),
        sku: z.string().nullish(),
        category: z.object({ name: z.string().nullish() }).nullish(),
        itemSubCategory: z.object({ name: z.string().nullish() }).nullish(),
        stockCount: z.number(),
        inventories: z.array(z.object({
            variantId: z.string().nullish(),
            variantKey: z.string().nullish(),
            sku: z.string().nullish(),
            branchName: z.string().nullish(),
            zoneName: z.string().nullish(),
            qty: z.number(),
            reservedQty: z.number().nullish(),
        })),
    })),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getVariantItemReport = {
    name: 'getVariantItemReport',
    title: 'Get Variant Item Report',
    description: 'Get current stock per item, broken down by variant, branch and zone, with pagination support. '
        + 'This is a stock report, not a sales report. Filtering by branch or zone leaves out items with no stock there.',
    inputSchema: GetVariantItemReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetVariantItemReportInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        // Without this the backend returns no stock
        const searchParams = new URLSearchParams({ isGetStock: 'true' });
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/report/item', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching variant item report: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetVariantItemReportOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getVariantItemReport };
