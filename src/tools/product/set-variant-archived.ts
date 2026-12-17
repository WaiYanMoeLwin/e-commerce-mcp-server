import { fetchBackendService } from '@/backend/client.js';
import { fetchItemState, loadItemForWrite, ObjectIdSchema, variantLabel } from '@/tools/product/product-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const SetVariantArchivedInputSchema = z.object({
    itemId: ObjectIdSchema.describe('The item _id from getItems'),
    variantId: ObjectIdSchema.describe('The variant _id from getItemById'),
    archived: z.boolean().describe('true hides the variant from sale, false brings it back'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof SetVariantArchivedInputSchema>;

const setVariantArchived = {
    name: 'setVariantArchived',
    title: 'Set Variant Archived',
    description: 'Archive one item variant so it is no longer sold, or unarchive it to sell it again. Its stock and history are kept. '
        + 'getItemById does not list archived variants. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: SetVariantArchivedInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const { item, error } = await loadItemForWrite(args.itemId, ctx);
        if (error) return error;

        const active = item.variants?.find((v) => v._id === args.variantId);
        const archived = item.archivedVariants.find((v) => v._id === args.variantId);
        const variant = active ?? archived;
        const itemName = item.nameTh ?? item.nameEn ?? args.itemId;
        if (!variant) return refusal(`Item ${itemName} has no variant ${args.variantId}.`);

        const label = `${itemName} (${variantLabel(variant)})`;
        // The backend route flips the state, so only call it when the state really has to change
        if (!!archived === args.archived) {
            return refusal(`${label} is already ${args.archived ? 'archived' : 'active'}; nothing to change.`);
        }

        const stock = item.inventories.filter((inv) => inv.variantId === args.variantId);
        const units = stock.reduce((sum, inv) => sum + inv.qty, 0);
        const reserved = stock.reduce((sum, inv) => sum + (inv.reservedQty ?? 0), 0);
        const otherActive = (item.variants ?? []).filter((v) => v._id !== args.variantId).length;
        const warnings = args.archived ? [
            ...(units ? [`${units} unit(s) in stock will no longer be sold.`] : []),
            ...(reserved ? [`${reserved} unit(s) are reserved for unpaid orders; those orders are not affected.`] : []),
            ...(otherActive === 0 ? [`This is the last active variant, so ${itemName} will have nothing left to sell.`] : []),
        ] : [];

        if (!args.confirm) {
            return confirmationPreview(`This will ${args.archived ? 'archive' : 'unarchive'} ${label}${args.archived ? ', so it is no longer sold' : ' so it can be sold again'}.`, {
                item: { itemId: item._id, name: itemName, sku: item.sku },
                variant: { variantId: variant._id, variant: variantLabel(variant), sku: variant.sku, price: variant.price },
                stock: stock.map((inv) => ({ location: `${inv.branch?.name ?? inv.branchId} / ${inv.zone?.name ?? inv.zoneId}`, qty: inv.qty, reservedQty: inv.reservedQty ?? 0 })),
                ...(warnings.length ? { warnings } : {}),
            });
        }

        const response = await fetchBackendService('/item/variant/archived', new URLSearchParams(), {
            method: 'POST',
            body: JSON.stringify([{ itemId: args.itemId, variantId: args.variantId }]),
        }, ctx);
        if (!response.ok) return backendError(`${args.archived ? 'archiving' : 'unarchiving'} ${label}`, response);

        // Read it back: the route toggles, so a change made in between would flip it the other way
        const after = await fetchItemState(args.itemId, ctx);
        const nowArchived = after.item ? after.item.archivedVariants.some((v) => v._id === args.variantId) : args.archived;
        const output = { success: nowArchived === args.archived, item: itemName, variant: variantLabel(variant), archived: nowArchived };
        return {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
            ...(nowArchived === args.archived ? {} : { isError: true }),
        };
    }
}

export { setVariantArchived };
