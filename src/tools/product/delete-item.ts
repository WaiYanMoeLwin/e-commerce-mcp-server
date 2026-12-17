import { fetchBackendService } from '@/backend/client.js';
import { loadItemForWrite, ObjectIdSchema, variantLabel } from '@/tools/product/product-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const DeleteItemInputSchema = z.object({
    itemId: ObjectIdSchema.describe('The item _id from getItems'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof DeleteItemInputSchema>;

const deleteItem = {
    name: 'deleteItem',
    title: 'Delete Item',
    description: 'Delete an item with all its variants. Only items with no stock left (and none reserved) can be deleted; '
        + 'remove the stock with changeStock first, or archive variants with setVariantArchived to stop selling them instead. '
        + 'There is no way to restore a deleted item. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: DeleteItemInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const { item, error } = await loadItemForWrite(args.itemId, ctx);
        if (error) return error;
        const itemName = item.nameTh ?? item.nameEn ?? args.itemId;

        // Deleting also hides the stock records, which would make physical goods disappear from every report
        const stocked = item.inventories.filter((inv) => inv.qty > 0 || (inv.reservedQty ?? 0) > 0);
        if (stocked.length) {
            return refusal(`${itemName} still has stock: `
                + stocked.map((inv) => `${inv.qty} available${inv.reservedQty ? ` + ${inv.reservedQty} reserved` : ''} at ${inv.branch?.name ?? inv.branchId} / ${inv.zone?.name ?? inv.zoneId}`).join(', ')
                + '. Remove it with changeStock (after unpaid orders are paid or cancelled), or archive the variants instead.');
        }

        const variants = [...(item.variants ?? []), ...item.archivedVariants];
        if (!args.confirm) {
            return confirmationPreview(`This will delete ${itemName} and its ${variants.length} variant(s). It cannot be restored.`, {
                item: { itemId: item._id, name: itemName, sku: item.sku, itemFrom: item.itemFrom },
                variants: variants.map((v) => ({ variantId: v._id, variant: variantLabel(v), sku: v.sku, archived: item.archivedVariants.includes(v) })),
            });
        }

        // The client always sends a JSON content type, and Fastify refuses that with an empty body
        const response = await fetchBackendService(`/item/delete/${args.itemId}`, new URLSearchParams(), { method: 'POST', body: '{}' }, ctx);
        if (!response.ok) return backendError(`deleting ${itemName}`, response);

        const output = { success: true, itemId: item._id, item: itemName, deletedVariants: variants.length };
        return {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
        };
    }
}

export { deleteItem };
