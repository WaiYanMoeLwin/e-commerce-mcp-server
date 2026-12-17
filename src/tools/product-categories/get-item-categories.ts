import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

const GetItemCategoriesInputSchema = z.object({
    search: z.string().optional().describe('Matches category name'),
    isActive: z.boolean().optional(),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(100).optional().default(100),
    sort: z.enum(['name', 'createdAt', 'updatedAt']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    lang: z.enum(['th', 'en']).optional(),
});

const CategorySchema = z.object({
    _id: z.string(),
    nameTh: z.string().nullish(),
    nameEn: z.string().nullish(),
    descriptionTh: z.string().nullish(),
    descriptionEn: z.string().nullish(),
    isActive: z.boolean().nullish(),
});

const GetItemCategoriesOutputSchema = z.object({
    items: z.array(CategorySchema.extend({
        name: z.string().nullish(),
        subCategories: z.array(CategorySchema).nullish(),
    })),
    totalItems: z.number(),
    page: z.number(),
    totalPages: z.number(),
    hasNext: z.boolean().optional(),
    hasPrevious: z.boolean().optional(),
});

const getItemCategories = {
    name: 'getItemCategories',
    title: 'Get Item Categories',
    description: 'Get a list of item categories and their sub-categories with pagination support',
    inputSchema: GetItemCategoriesInputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
    handler: async (args: z.infer<typeof GetItemCategoriesInputSchema>, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (value !== undefined && value !== null) {
                searchParams.append(key, String(value));
            }
        }

        const response = await fetchBackendService('/itemCategory', searchParams, {
            method: 'GET'
        }, ctx);

        if (!response.ok) {
            return {
                content: [{ type: 'text', text: `Error fetching item categories: ${response.status} ${response.statusText}` }],
                isError: true,
            };
        }

        const data = GetItemCategoriesOutputSchema.parse(await response.json());
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { getItemCategories };
