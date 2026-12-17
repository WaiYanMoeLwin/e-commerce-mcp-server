import { fetchBackendService } from '@/backend/client.js';
import { SupplierSchema } from '@/tools/supplier/supplier-schema.js';
import { z } from 'zod';

const GetSuppliersInputSchema = z.object({
    search: z.string().optional().describe('Matches first name, last name, username or email, but not partner name'),
    role: z.enum(['PRIMARY_ADMIN', 'ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF', 'PARTNER']).optional(),
    branchId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    isActive: z.boolean().optional(),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(['username', 'role', 'isActive', 'createdAt', 'updatedAt']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
});

const GetSuppliersOutputSchema = z.object({
    items: z.array(SupplierSchema),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getSuppliers = {
    name: 'getSuppliers',
    title: 'Get Suppliers',
    description: 'Get a list of staff and partner accounts with their role, branch and contact details, with pagination support. '
        + 'To find a partner by name or get a partnerId for other tools, set role to PARTNER and look through the results.',
    inputSchema: GetSuppliersInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetSuppliersInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/supplier', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching suppliers: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetSuppliersOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getSuppliers };
