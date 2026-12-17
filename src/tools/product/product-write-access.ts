import { fetchBackendService } from '@/backend/client.js';
import { fetchProfile } from '@/backend/profile.js';
import { backendError, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

// The roles the backend lets create, update and delete items. The archive route itself
// accepts any logged-in account, so the product tools check the role here.
const PRODUCT_WRITE_ROLES = ['PRIMARY_ADMIN', 'ADMIN', 'DIRECTOR'];

export const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const VariantSchema = z.object({
    _id: z.string(),
    axis1Th: z.string().nullish(),
    axis1En: z.string().nullish(),
    axis2Th: z.string().nullish(),
    axis2En: z.string().nullish(),
    sku: z.string().nullish(),
    price: z.number().nullish(),
});

const ItemResponseSchema = z.object({
    data: z.object({
        _id: z.string(),
        nameTh: z.string().nullish(),
        nameEn: z.string().nullish(),
        sku: z.string().nullish(),
        itemFrom: z.string().nullish(),
        deleted: z.boolean().nullish(),
        // Archived variants are left out here
        variants: z.array(VariantSchema).nullish(),
        inventories: z.array(z.object({
            variantId: z.string().nullish(),
            branch: z.object({ name: z.string().nullish() }).nullish(),
            zone: z.object({ name: z.string().nullish() }).nullish(),
            branchId: z.string(),
            zoneId: z.string().nullish(),
            qty: z.number(),
            reservedQty: z.number().nullish(),
        })),
    }),
});

const ArchivedResponseSchema = z.object({
    data: z.object({
        variants: z.array(VariantSchema).nullish(),
    }),
});

export type Variant = z.infer<typeof VariantSchema>;
export type ItemState = z.infer<typeof ItemResponseSchema>['data'] & { archivedVariants: Variant[] };

export const variantLabel = (v: Variant) =>
    [v.axis1Th ?? v.axis1En, v.axis2Th ?? v.axis2En].filter(Boolean).join(' / ') || 'default';

type Result = { item: ItemState; error?: never } | { item?: never; error: ReturnType<typeof refusal> };

// Checks the user's role and loads the item with its active and archived variants
export async function loadItemForWrite(itemId: string, ctx: any): Promise<Result> {
    const { profile, response } = await fetchProfile(ctx);
    if (!profile) return { error: await backendError('checking your account', response) };
    if (profile.isActive === false || !PRODUCT_WRITE_ROLES.includes(profile.role)) {
        return { error: refusal(`Your account (${profile.role}) is not allowed to change products; only admins and directors can.`) };
    }
    const item = await fetchItemState(itemId, ctx);
    if ('error' in item) return item;
    if (item.item.deleted) return { error: refusal(`Item ${item.item.nameTh ?? itemId} has been deleted.`) };
    return item;
}

export async function fetchItemState(itemId: string, ctx: any): Promise<Result> {
    const [itemResponse, archivedResponse] = await Promise.all([
        fetchBackendService(`/item/${itemId}`, new URLSearchParams(), { method: 'GET' }, ctx),
        fetchBackendService('/item/variant/archived', new URLSearchParams({ itemId, page: '1', pageSize: '1000' }), { method: 'GET' }, ctx),
    ]);
    if (!itemResponse.ok) return { error: await backendError(`fetching item ${itemId}`, itemResponse) };
    if (!archivedResponse.ok) return { error: await backendError(`fetching archived variants of item ${itemId}`, archivedResponse) };
    const { data } = ItemResponseSchema.parse(await itemResponse.json());
    const archived = ArchivedResponseSchema.parse(await archivedResponse.json()).data.variants ?? [];
    return { item: { ...data, archivedVariants: archived } };
}
