import { fetchBackendService } from '@/backend/client.js';
import { canUseBranch, loadVariantStock, locationLabel, ObjectIdSchema, postMovement, resolveLocation } from '@/tools/inventory/inventory-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const MoveVariantLocationInputSchema = z.object({
    itemId: ObjectIdSchema.describe('The item _id from getItems'),
    variantId: ObjectIdSchema.describe('The variant _id from getItemById'),
    toBranchId: ObjectIdSchema.describe('Branch to move the stock to, from getBranches'),
    toZoneId: ObjectIdSchema.describe('Zone in that branch, from getBranches'),
    reason: z.string().min(1).max(500).describe('Why the stock moves; stored in the movement log'),
    fromBranchId: ObjectIdSchema.optional().describe('Only needed when the variant is stocked in more than one place'),
    fromZoneId: ObjectIdSchema.optional().describe('Only needed when the variant is stocked in more than one place'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof MoveVariantLocationInputSchema>;

const BranchResponseSchema = z.object({
    data: z.object({
        _id: z.string(),
        name: z.string(),
        isActive: z.boolean().nullish(),
        // The backend already leaves out archived zones here
        zones: z.array(z.object({ _id: z.string(), name: z.string().nullish(), isActive: z.boolean().nullish() })).nullish(),
    }),
});

const moveVariantLocation = {
    name: 'moveVariantLocation',
    title: 'Move Variant Location',
    description: 'Move ALL stock of one item variant to another branch or zone, and make that its location for future sales. '
        + 'The backend cannot move only part of the stock. Not allowed while units are reserved for unpaid online orders. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: MoveVariantLocationInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const stock = await loadVariantStock(args.itemId, args.variantId, ctx);
        if (stock.error) return stock.error;
        const from = resolveLocation(stock.value, args.fromBranchId, args.fromZoneId);
        if (from.error) return from.error;
        const { itemName, variantLabel, sku, profile, inventories } = stock.value;
        const inv = from.value;
        const label = `${itemName} (${variantLabel})`;

        if (inv.branchId === args.toBranchId && inv.zoneId === args.toZoneId) {
            return refusal(`${label} is already in ${locationLabel(inv)}.`);
        }
        // Moving onto an existing record would leave two records for the variant in one place
        const existing = inventories.find((i) => i.branchId === args.toBranchId && i.zoneId === args.toZoneId);
        if (existing) {
            return refusal(`${label} already has a stock record in ${locationLabel(existing)}; moving there would duplicate it. Use changeStock instead.`);
        }
        // Pending online orders keep the old location; their sale or cancellation would then miss the stock
        if ((inv.reservedQty ?? 0) > 0) {
            return refusal(`${label} has ${inv.reservedQty} unit(s) reserved for unpaid online orders at ${locationLabel(inv)}. Move it after those orders are paid or cancelled.`);
        }
        if (!canUseBranch(profile, args.toBranchId)) {
            return refusal(`Your account (${profile.role}) can only move stock within its own branch.`);
        }

        const branchResponse = await fetchBackendService(`/branch/${args.toBranchId}`, new URLSearchParams(), { method: 'GET' }, ctx);
        if (!branchResponse.ok) return backendError(`fetching branch ${args.toBranchId}`, branchResponse);
        const { data: branch } = BranchResponseSchema.parse(await branchResponse.json());
        const zone = branch.zones?.find((z) => z._id === args.toZoneId);
        if (!zone) {
            return refusal(`Branch ${branch.name} has no zone ${args.toZoneId}. Its zones are: ${(branch.zones ?? []).map((z) => `${z.name} (${z._id})`).join(', ') || 'none'}.`);
        }
        if (branch.isActive === false || zone.isActive === false) {
            return refusal(`${branch.name} / ${zone.name} is inactive; stock cannot be moved there.`);
        }

        const toLabel = `${branch.name} / ${zone.name}`;
        if (!args.confirm) {
            return confirmationPreview(`This will move all ${inv.qty} unit(s) of ${label} from ${locationLabel(inv)} to ${toLabel}. Future sales of this variant will come from ${toLabel}.`, {
                item: { itemId: args.itemId, name: itemName, variantId: args.variantId, variant: variantLabel, sku },
                from: { branchId: inv.branchId, branch: inv.branch?.name, zoneId: inv.zoneId, zone: inv.zone?.name, qty: inv.qty },
                to: { branchId: branch._id, branch: branch.name, zoneId: zone._id, zone: zone.name },
                reason: args.reason,
            });
        }

        const result = await postMovement({
            itemId: args.itemId,
            variantId: args.variantId,
            type: 'transfer',
            qty: inv.qty,
            reason: args.reason,
            from: { branchId: inv.branchId, zoneId: inv.zoneId },
            to: { branchId: branch._id, zoneId: zone._id },
        }, ctx);
        if (!result.movements) return backendError(`moving ${label}`, result.response);

        const after = await loadVariantStock(args.itemId, args.variantId, ctx);
        const output = {
            success: true,
            item: itemName,
            variant: variantLabel,
            from: locationLabel(inv),
            to: toLabel,
            qty: inv.qty,
            ...(after.value ? { stockedIn: after.value.inventories.map((i) => ({ location: locationLabel(i), qty: i.qty })) } : {}),
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
        };
    }
}

export { moveVariantLocation };
