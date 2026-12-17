import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

// search and sorting by name are left out because the backend looks for fields branches do not have
const GetBranchesInputSchema = z.object({
    isActive: z.boolean().optional(),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(100),
    sort: z.enum(['positionIndex', 'code', 'createdAt', 'updatedAt']).optional().default('positionIndex'),
    order: z.enum(['asc', 'desc']).optional().default('asc'),
});

const GetBranchesOutputSchema = z.object({
    items: z.array(z.object({
        _id: z.string(),
        code: z.string().nullish(),
        name: z.string(),
        phoneNumber: z.string().nullish(),
        address: z.string().nullish(),
        remark: z.string().nullish(),
        isActive: z.boolean().nullish(),
        zones: z.array(z.object({
            _id: z.string(),
            code: z.string().nullish(),
            name: z.string().nullish(),
            isActive: z.boolean().nullish(),
            isArchived: z.boolean().nullish(),
        })).nullish(),
    })),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getBranches = {
    name: 'getBranches',
    title: 'Get Branches',
    description: 'Get the shop\'s branches with their contact details and zones (stock locations). '
        + 'Use this to find the branchId and zoneId that other tools need. The branch with code ONLINE is the online store.',
    inputSchema: GetBranchesInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetBranchesInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/branch', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching branches: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetBranchesOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getBranches };
