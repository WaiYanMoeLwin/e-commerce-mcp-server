import { fetchReport, LimitSchema, ObjectIdSchema, ReportInputSchema } from '@/tools/report/fetch-report.js';
import { z } from 'zod';

const GetBestItemSellerReportInputSchema = ReportInputSchema.extend({
    search: z.string().optional().describe('Matches item name'),
    categoryId: ObjectIdSchema.optional(),
    itemSubCategoryId: ObjectIdSchema.optional(),
    orderType: z.enum(['ONLINE', 'POS']).optional(),
    sort: z.enum(['totalSales', 'qty', 'totalOrders', 'totalProfit', 'totalCost', 'name']).optional().default('totalSales')
        .describe('qty ranks by units sold, but the number of units is not returned'),
    limit: LimitSchema,
});

// Left out because the backend inflates them: shipping fees (counted once per item
// in an order) and the overall totalOrders (counts an order once per item)
const GetBestItemSellerReportOutputSchema = z.object({
    items: z.array(z.object({
        id: z.string(),
        name: z.string().nullish(),
        categoryNameTh: z.string().nullish(),
        subCategoryNameTh: z.string().nullish(),
        branchName: z.string().nullish(),
        zoneName: z.string().nullish(),
        totalSales: z.number(),
        totalCost: z.number(),
        totalProfit: z.number(),
        totalOrders: z.number(),
    })),
    total: z.object({
        totalSales: z.number(),
        totalCost: z.number(),
        totalProfit: z.number(),
    }),
});

const getBestItemSellerReport = {
    name: 'getBestItemSellerReport',
    title: 'Get Best Item Seller Report',
    description: 'Get the best-selling items for completed orders, with sales, cost and profit. '
        + 'An item sold in several branches or zones has one row for each. Sales and profit exclude order discounts and shipping fees.',
    inputSchema: GetBestItemSellerReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetBestItemSellerReportInputSchema>, extra: any) =>
        fetchReport('/report/bestItemSeller', args, GetBestItemSellerReportOutputSchema, extra),
}

export { getBestItemSellerReport };
