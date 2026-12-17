import { fetchReport, ReportInputSchema } from '@/tools/report/fetch-report.js';
import { z } from 'zod';

// The backend also accepts product filters, but then still counts the whole order's value
const GetDailySalesReportInputSchema = ReportInputSchema.extend({
    orderType: z.enum(['ONLINE', 'POS']).optional(),
    method: z.enum(['CASH', 'QR_PROMPTPAY', 'CREDIT_CARD', 'BANK_TRANSFER']).optional().describe('Payment method'),
    sort: z.enum(['date', 'totalSales', 'totalOrders']).optional().default('date'),
    order: z.enum(['asc', 'desc']).optional().default('asc'),
});

const GetDailySalesReportOutputSchema = z.object({
    items: z.array(z.object({
        date: z.string(),
        totalOrders: z.number(),
        totalSales: z.number(),
    })),
    total: z.object({
        totalOrders: z.number(),
        totalSales: z.number(),
    }),
});

const getDailySalesReport = {
    name: 'getDailySalesReport',
    title: 'Get Daily Sales Report',
    description: 'Get sales and order counts per day for completed orders, with the total for the period. '
        + 'Sales are what customers paid, after discounts and including shipping fees. Use this for overall sales questions.',
    inputSchema: GetDailySalesReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetDailySalesReportInputSchema>, extra: any) =>
        fetchReport('/report/dailySales', args, GetDailySalesReportOutputSchema, extra),
}

export { getDailySalesReport };
