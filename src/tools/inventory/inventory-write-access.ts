import { fetchBackendService } from '@/backend/client.js';
import { fetchProfile, type Profile } from '@/backend/profile.js';
import { backendError, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

// The backend's /stock/movements accepts any logged-in account, so the stock tools check
// the role here. Partners must not change the shop's stock.
const STOCK_WRITE_ROLES = ['PRIMARY_ADMIN', 'ADMIN', 'DIRECTOR', 'MANAGER', 'STAFF'];
// These roles can only change stock in their own branch
const BRANCH_SCOPED_ROLES = ['MANAGER', 'STAFF'];

export const ObjectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const InventorySchema = z.object({
    variantId: z.string().nullish(),
    variantKey: z.string().nullish(),
    branchId: z.string(),
    branch: z.object({ name: z.string().nullish() }).nullish(),
    zoneId: z.string().nullish(),
    zone: z.object({ name: z.string().nullish() }).nullish(),
    qty: z.number(),
    reservedQty: z.number().nullish(),
});

const ItemResponseSchema = z.object({
    data: z.object({
        _id: z.string(),
        nameTh: z.string().nullish(),
        nameEn: z.string().nullish(),
        variants: z.array(z.object({
            _id: z.string(),
            axis1Th: z.string().nullish(),
            axis1En: z.string().nullish(),
            axis2Th: z.string().nullish(),
            axis2En: z.string().nullish(),
            sku: z.string().nullish(),
            price: z.number().nullish(),
        })).nullish(),
        inventories: z.array(InventorySchema),
    }),
});

export type Inventory = z.infer<typeof InventorySchema>;

export type VariantStock = {
    profile: Profile;
    itemId: string;
    itemName: string;
    variantId: string;
    variantLabel: string;
    sku: string | null | undefined;
    price: number | null | undefined;
    inventories: Inventory[];
};

type Result<T> = { value: T; error?: never } | { value?: never; error: ReturnType<typeof refusal> };

export const locationLabel = (inv: Inventory) => `${inv.branch?.name ?? inv.branchId} / ${inv.zone?.name ?? inv.zoneId}`;

export function canUseBranch(profile: Profile, branchId: string) {
    return !BRANCH_SCOPED_ROLES.includes(profile.role) || (!!profile.branchId && profile.branchId === branchId);
}

// Checks the user's role and loads the variant with every place it is stocked
export async function loadVariantStock(itemId: string, variantId: string, ctx: any): Promise<Result<VariantStock>> {
    const [{ profile, response: profileResponse }, itemResponse] = await Promise.all([
        fetchProfile(ctx),
        fetchBackendService(`/item/${itemId}`, new URLSearchParams({ variantId }), { method: 'GET' }, ctx),
    ]);
    if (!profile) return { error: await backendError('checking your account', profileResponse) };
    if (profile.isActive === false || !STOCK_WRITE_ROLES.includes(profile.role)) {
        return { error: refusal(`Your account (${profile.role}) is not allowed to change stock.`) };
    }
    if (!itemResponse.ok) return { error: await backendError(`fetching item ${itemId}`, itemResponse) };

    const { data } = ItemResponseSchema.parse(await itemResponse.json());
    const variant = data.variants?.find((v) => v._id === variantId);
    if (!variant) return { error: refusal(`Item ${data.nameTh ?? itemId} has no variant ${variantId}. Get the variant _id from getItemById.`) };

    return {
        value: {
            profile,
            itemId,
            itemName: data.nameTh ?? data.nameEn ?? itemId,
            variantId,
            variantLabel: [variant.axis1Th ?? variant.axis1En, variant.axis2Th ?? variant.axis2En].filter(Boolean).join(' / ') || 'default',
            sku: variant.sku,
            price: variant.price,
            inventories: data.inventories.filter((inv) => inv.variantId === variantId),
        },
    };
}

// Picks the stock record to change: the one given, or the only one there is
export function resolveLocation(stock: VariantStock, branchId?: string, zoneId?: string): Result<Inventory> {
    const label = `${stock.itemName} (${stock.variantLabel})`;
    if (stock.inventories.length === 0) {
        return { error: refusal(`${label} has no stock record anywhere yet. Set up its location in the admin website first.`) };
    }
    let inv: Inventory | undefined;
    if (branchId || zoneId) {
        inv = stock.inventories.find((i) => (!branchId || i.branchId === branchId) && (!zoneId || i.zoneId === zoneId));
        if (!inv) {
            return { error: refusal(`${label} is not stocked in that branch/zone. It is stocked in: ${stock.inventories.map(locationLabel).join(', ')}.`) };
        }
    } else if (stock.inventories.length === 1) {
        inv = stock.inventories[0]!;
    } else {
        return { error: refusal(`${label} is stocked in several places; give branchId and zoneId for one of: `
            + stock.inventories.map((i) => `${locationLabel(i)} (branchId ${i.branchId}, zoneId ${i.zoneId})`).join(', ') + '.') };
    }
    if (!canUseBranch(stock.profile, inv.branchId)) {
        return { error: refusal(`${label} is stocked in ${locationLabel(inv)}, another branch. Your account (${stock.profile.role}) can only change stock in its own branch.`) };
    }
    return { value: inv };
}

const MovementResponseSchema = z.object({
    data: z.array(z.object({
        type: z.string().nullish(),
        beforeQty: z.number().nullish(),
        afterQty: z.number().nullish(),
        qty: z.number().nullish(),
    })),
});

export async function postMovement(movement: Record<string, unknown>, ctx: any) {
    const response = await fetchBackendService('/stock/movements', new URLSearchParams(), {
        method: 'POST',
        body: JSON.stringify([movement]),
    }, ctx);
    if (!response.ok) return { response };
    return { movements: MovementResponseSchema.parse(await response.json()).data };
}
