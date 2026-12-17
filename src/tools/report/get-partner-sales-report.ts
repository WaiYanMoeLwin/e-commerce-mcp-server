import { fetchReport, LimitSchema, ObjectIdSchema, ReportInputSchema } from '@/tools/report/fetch-report.js';
import { z } from 'zod';

const GetPartnerSalesReportInputSchema = ReportInputSchema.extend({
    search: z.string().optional().describe('Matches partner name'),
    partnerId: ObjectIdSchema.optional(),
    categoryId: ObjectIdSchema.optional(),
    itemSubCategoryId: ObjectIdSchema.optional(),
    orderType: z.enum(['ONLINE', 'POS']).optional(),
    sort: z.enum(['totalSales', 'totalCost', 'totalProfit', 'totalQty', 'totalOrders', 'partnerName']).optional().default('totalSales'),
    limit: LimitSchema,
});

const GetPartnerSalesReportOutputSchema = z.object({
    items: z.array(z.object({
        partnerId: z.string(),
        partnerName: z.string().nullish(),
        totalSales: z.number(),
        totalCost: z.number(),
        totalProfit: z.number(),
        totalQty: z.number(),
        totalOrders: z.number(),
    })),
    total: z.object({
        totalSales: z.number(),
        totalCost: z.number(),
        totalProfit: z.number(),
        totalQty: z.number(),
    }),
});

const getPartnerSalesReport = {
    name: 'getPartnerSalesReport',
    title: 'Get Partner Sales Report',
    description: 'Get sales, cost, profit and units sold per partner for completed orders. '
        + 'Only covers items supplied by partners. Sales and profit exclude order discounts and shipping fees.',
    inputSchema: GetPartnerSalesReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    // With paging on, the backend's totals only cover the current page
    handler: async (args: z.infer<typeof GetPartnerSalesReportInputSchema>, extra: any) =>
        fetchReport('/report/partnerSales', { ...args, unlimited: true }, GetPartnerSalesReportOutputSchema, extra),
}

export { getPartnerSalesReport };
