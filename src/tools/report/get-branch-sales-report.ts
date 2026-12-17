import { fetchReport, LimitSchema, ObjectIdSchema, ReportInputSchema } from '@/tools/report/fetch-report.js';
import { z } from 'zod';

const GetBranchSalesReportInputSchema = ReportInputSchema.extend({
    categoryId: ObjectIdSchema.optional(),
    itemSubCategoryId: ObjectIdSchema.optional(),
    sort: z.enum(['totalSales', 'totalCost', 'totalOrders', 'branchName']).optional().default('totalSales'),
    limit: LimitSchema,
});

// totalShippingFee and totalProfit are left out because the backend
// counts an order's shipping fee once per item in the order
const GetBranchSalesReportOutputSchema = z.object({
    items: z.array(z.object({
        branchId: z.string().nullish(),
        branchName: z.string().nullish(),
        zoneId: z.string().nullish(),
        zoneName: z.string().nullish(),
        totalSales: z.number(),
        totalCost: z.number(),
        totalOrders: z.number(),
    })),
    total: z.object({
        totalSales: z.number(),
        totalCost: z.number(),
        totalOrders: z.number(),
    }),
});

const getBranchSalesReport = {
    name: 'getBranchSalesReport',
    title: 'Get Branch Sales Report',
    description: 'Get sales, cost and order counts per branch and zone for completed orders. '
        + 'Sales exclude order discounts and shipping fees. Gross profit is totalSales minus totalCost.',
    inputSchema: GetBranchSalesReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetBranchSalesReportInputSchema>, extra: any) =>
        fetchReport('/report/branchSales', args, GetBranchSalesReportOutputSchema, extra),
}

export { getBranchSalesReport };
