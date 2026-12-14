import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

export const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

export const ReportInputSchema = z.object({
    startDate: z.iso.date().describe('First date to include, YYYY-MM-DD'),
    endDate: z.iso.date().describe('Last date to include, YYYY-MM-DD'),
    branchId: ObjectIdSchema.optional(),
    zoneId: ObjectIdSchema.optional(),
    order: z.enum(['asc', 'desc']).optional().default('desc'),
});

// These reports have no paging in the backend, so long results are cut here
export const LimitSchema = z.number().int().min(1).max(200).optional().default(50)
    .describe('Maximum number of rows to return. total always covers every row.');

type ReportData = { items: unknown[]; total: unknown };

export async function fetchReport<T extends ReportData>(
    path: string,
    args: Record<string, unknown> & { limit?: number },
    outputSchema: z.ZodType<T>,
    extra: any
) {
    const ctx = extra.http.authInfo.extra;
    const { limit, ...filters } = args;
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== null) {
            const text = String(value);
            // The backend uses search as a regular expression without escaping it
            searchParams.append(key, key === 'search' ? text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : text);
        }
    }

    const response = await fetchBackendService(path, searchParams, {
        method: 'GET'
    }, ctx);

    if (!response.ok) {
        return {
            content: [{ type: 'text', text: `Error fetching report ${path}: ${response.status} ${response.statusText}` }],
            isError: true,
        };
    }

    const { data: report } = z.object({ data: outputSchema }).parse(await response.json());
    const data = { ...report, items: report.items.slice(0, limit), totalItems: report.items.length };
    return {
        content: [{ type: 'text', text: JSON.stringify(data) }],
        structuredContent: data,
    };
}
