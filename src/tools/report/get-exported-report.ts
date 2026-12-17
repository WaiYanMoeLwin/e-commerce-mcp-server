import { fetchBackendService } from '@/backend/client.js';
import { ObjectIdSchema } from '@/tools/report/fetch-report.js';
import { createDownloadUrl, DOWNLOAD_TTL_MINUTES } from '@/utils/downloads.js';
import { z } from 'zod';

const GetExportedReportInputSchema = z.object({
    type: z.enum(['DAILY_SALES', 'VARIANT_SALES', 'BRANCH_SALES', 'BEST_SELLER', 'PARTNER_SALES', 'SALE_HISTORY', 'ITEM_SALES'])
        .describe('SALE_HISTORY lists every order, including unpaid and cancelled ones. ITEM_SALES is current stock and ignores the dates.'),
    format: z.enum(['EXCEL', 'PDF']).optional().default('EXCEL'),
    startDate: z.iso.date().describe('First date to include, YYYY-MM-DD'),
    endDate: z.iso.date().describe('Last date to include, YYYY-MM-DD'),
    branchId: ObjectIdSchema.optional(),
});

const getExportedReport = {
    name: 'getExportedReport',
    title: 'Get Exported Report',
    description: `Export a report as an Excel or PDF file. Returns a download link that works for ${DOWNLOAD_TTL_MINUTES} minutes; give it to the user. `
        + 'To answer questions about the numbers, use the other report tools instead.',
    inputSchema: GetExportedReportInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetExportedReportInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        // ITEM_SALES has no stock without isGetStock
        const searchParams = new URLSearchParams({ isGetStock: 'true' });
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/report/export', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error exporting report: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const filename = `${args.type.toLowerCase()}_${args.startDate}_${args.endDate}.${args.format === 'PDF' ? 'pdf' : 'xlsx'}`;
        const url = createDownloadUrl({
            data: Buffer.from(await response.arrayBuffer()),
            contentType: response.headers.get('content-type') ?? 'application/octet-stream',
            filename,
        });
        const data = { filename, url, expiresInMinutes: DOWNLOAD_TTL_MINUTES };
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getExportedReport };
