import { fetchBackendService } from '@/backend/client.js';
import { SupplierDetailsSchema } from '@/tools/supplier/supplier-schema.js';
import { z } from 'zod';

const GetSupplierDetailsInputSchema = z.object({
    supplierId: z.string().regex(/^[a-f\d]{24}$/i).describe('The supplier _id from getSuppliers, or a partnerId from another tool'),
});

const GetSupplierDetailsOutputSchema = z.object({
    data: SupplierDetailsSchema,
});

const getSupplierDetails = {
    name: 'getSupplierDetails',
    title: 'Get Supplier Details',
    description: 'Get one staff or partner account, including its address and the POS terminals in its branch. '
        + 'inPos is true for the terminals the account is assigned to.',
    inputSchema: GetSupplierDetailsInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetSupplierDetailsInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const response = await fetchBackendService(`/supplier/${args.supplierId}`, new URLSearchParams(), {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            // The backend responds with 500 rather than 404 when the supplier does not exist
            return {
                content: [{ type: 'text', text: `Error fetching supplier ${args.supplierId}: ${response.status} ${response.statusText}. The supplier may not exist.` }],
                isError: true,
            };
        }

        const { data } = GetSupplierDetailsOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getSupplierDetails };
