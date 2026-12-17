import { fetchReport, LimitSchema, ObjectIdSchema, ReportInputSchema } from '@/tools/report/fetch-report.js';
import { z } from 'zod';

const GetVariantSalesReportInputSchema = ReportInputSchema.extend({
    search: z.string().optional().describe('Matches item name'),
    categoryId: ObjectIdSchema.optional(),
    itemSubCategoryId: ObjectIdSchema.optional(),
    orderType: z.enum(['ONLINE', 'POS']).optional(),
    method: z.enum(['CASH', 'QR_PROMPTPAY', 'CREDIT_CARD', 'BANK_TRANSFER']).optional().describe('Payment method'),
    sort: z.enum(['totalSales', 'totalOrders', 'name', 'unitPrice', 'cost']).optional().default('totalSales'),
    limit: LimitSchema,
});

const GetVariantSalesReportOutputSchema = z.object({
    items: z.array(z.object({
        itemId: z.string(),
        variantId: z.string().nullish(),
        name: z.string().nullish(),
        variantKey: z.string().nullish(),
        categoryNameTh: z.string().nullish(),
        subCategoryNameTh: z.string().nullish(),
        cost: z.number().nullish(),
        unitPrice: z.number().nullish(),
        totalSales: z.number(),
        totalOrders: z.number(),
    })),
    // The backend's overall totalOrders counts an order once per variant in it
    total: z.object({ totalSales: z.number() }),
});

const getVariantSalesReport = {
    name: 'getVariantSalesReport',
    title: 'Get Variant Sales Report',
    description: 'Get sales per item variant for completed orders. '
        + 'Sales exclude order discounts and shipping fees. totalOrders is a number of orders, not units sold.',
    inputSchema: GetVariantSalesReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetVariantSalesReportInputSchema>, extra: any) =>
        fetchReport('/report/variantSales', args, GetVariantSalesReportOutputSchema, extra),
}

export { getVariantSalesReport };
