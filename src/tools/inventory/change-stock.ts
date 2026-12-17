import { loadVariantStock, locationLabel, ObjectIdSchema, postMovement, resolveLocation } from '@/tools/inventory/inventory-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const ChangeStockInputSchema = z.object({
    itemId: ObjectIdSchema.describe('The item _id from getItems'),
    variantId: ObjectIdSchema.describe('The variant _id from getItemById'),
    action: z.enum(['STOCK_IN', 'STOCK_OUT', 'SET_COUNT'])
        .describe('STOCK_IN adds quantity, STOCK_OUT removes it, SET_COUNT sets the available quantity to an exact number after a stock count'),
    quantity: z.number().int().min(0).max(100000)
        .describe('Units to add or remove, or the new available quantity for SET_COUNT'),
    reason: z.string().min(1).max(500).describe('Why the stock changes, e.g. "Delivery from supplier", "Damaged", "Monthly count"; stored in the movement log'),
    branchId: ObjectIdSchema.optional().describe('Only needed when the variant is stocked in more than one place'),
    zoneId: ObjectIdSchema.optional().describe('Only needed when the variant is stocked in more than one place'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof ChangeStockInputSchema>;

const MOVEMENT_TYPE = { STOCK_IN: 'stock-in', STOCK_OUT: 'stock-out', SET_COUNT: 'adjust' } as const;

const changeStock = {
    name: 'changeStock',
    title: 'Change Stock',
    description: 'Add stock (STOCK_IN), remove stock (STOCK_OUT) or set the counted quantity (SET_COUNT) of one item variant where it is stocked. '
        + 'Quantities are the available stock (qty); units reserved for unpaid online orders (reservedQty) are not changed. '
        + 'Every change is written to the movement log with the reason. To move a variant to another branch or zone use moveVariantLocation. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: ChangeStockInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        if (args.action !== 'SET_COUNT' && args.quantity === 0) {
            return refusal('quantity must be at least 1 to add or remove stock.');
        }

        const stock = await loadVariantStock(args.itemId, args.variantId, ctx);
        if (stock.error) return stock.error;
        const location = resolveLocation(stock.value, args.branchId, args.zoneId);
        if (location.error) return location.error;
        const { itemName, variantLabel, sku } = stock.value;
        const inv = location.value;

        const before = inv.qty;
        const after = args.action === 'STOCK_IN' ? before + args.quantity
            : args.action === 'STOCK_OUT' ? before - args.quantity
            : args.quantity;
        const label = `${itemName} (${variantLabel}) at ${locationLabel(inv)}`;
        if (after < 0) {
            return refusal(`Cannot remove ${args.quantity} from ${label}: only ${before} available${inv.reservedQty ? ` (${inv.reservedQty} more are reserved for unpaid orders)` : ''}.`);
        }
        if (args.action === 'SET_COUNT' && after === before) {
            return refusal(`${label} already has ${before} available; nothing to change.`);
        }

        const change = { qtyBefore: before, qtyAfter: after, difference: after - before, reservedQty: inv.reservedQty ?? 0 };
        if (!args.confirm) {
            return confirmationPreview(`This will change the available stock of ${label} from ${before} to ${after} (${after - before >= 0 ? '+' : ''}${after - before}).`, {
                item: { itemId: args.itemId, name: itemName, variantId: args.variantId, variant: variantLabel, sku },
                location: { branchId: inv.branchId, branch: inv.branch?.name, zoneId: inv.zoneId, zone: inv.zone?.name },
                action: args.action,
                change,
                reason: args.reason,
            });
        }

        const place = { branchId: inv.branchId, zoneId: inv.zoneId, branchName: inv.branch?.name, zoneName: inv.zone?.name };
        const result = await postMovement({
            itemId: args.itemId,
            variantId: args.variantId,
            type: MOVEMENT_TYPE[args.action],
            qty: args.quantity,
            reason: args.reason,
            ...(args.action === 'STOCK_OUT' ? { from: place } : { to: place }),
            ...(args.action === 'SET_COUNT' ? { meta: { newQty: args.quantity } } : {}),
        }, ctx);
        if (!result.movements) return backendError(`changing the stock of ${label}`, result.response);

        const [movement] = result.movements;
        const output = {
            success: true,
            item: itemName,
            variant: variantLabel,
            location: locationLabel(inv),
            qtyBefore: movement?.beforeQty ?? before,
            qtyAfter: movement?.afterQty ?? after,
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
        };
    }
}

export { changeStock };
