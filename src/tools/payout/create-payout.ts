import { fetchBackendService } from '@/backend/client.js';
import { PartnerSchema, PayoutOrderItemSchema, requirePayoutRole } from '@/tools/payout/payout-schema.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const CreatePayoutInputSchema = z.object({
    orderItemIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(200)
        .describe('orderItemId values from getPendingPayouts (not orderId). Items from several partners make one payout per partner.'),
    payoutPeriodDate: z.iso.date().optional().describe('The period the payout covers, YYYY-MM-DD'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof CreatePayoutInputSchema>;

const PendingItemSchema = PayoutOrderItemSchema.extend({
    status: z.string().nullish(),
    payment: z.object({ status: z.string().nullish() }).nullish(),
});

const PendingListSchema = z.object({
    items: z.array(z.object({
        partnerId: z.string(),
        partner: PartnerSchema,
        items: z.array(PendingItemSchema),
    })),
    totalPages: z.number(),
});

const CreateResponseSchema = z.object({
    data: z.array(z.object({ _id: z.string(), code: z.string(), status: z.string() })),
});

type PendingItem =z.infer<typeof PendingItemSchema> & { partnerId: string; partnerName: string | null | undefined };

// The backend only checks that an item is a partner item without a payout. Only items of
// completed, paid orders are paid out here, so a later return or cancellation cannot leave
// the partner paid for goods the shop got back.
async function loadEligibleItems(ids: string[], ctx: any) {
    const wanted = new Set(ids);
    const found = new Map<string, PendingItem>();
    for (let page = 1; page <= 50 && found.size < wanted.size; page++) {
        const response = await fetchBackendService('/payout/pending/list',
            new URLSearchParams({ status: 'COMPLETED', page: String(page), pageSize: '100' }), { method: 'GET' }, ctx);
        if (!response.ok) return { response };
        const list = PendingListSchema.parse(await response.json());
        for (const group of list.items) {
            for (const item of group.items) {
                if (item.orderItemId && wanted.has(item.orderItemId)) {
                    found.set(item.orderItemId, { ...item, partnerId: group.partnerId, partnerName: group.partner?.partnerName ?? group.partner?.contactName });
                }
            }
        }
        if (page >= list.totalPages) break;
    }
    return { found };
}

const lineCost = (item: PendingItem) => (item.cost ?? 0) * (item.qty ?? 0);

// Same totals the backend stores on the payout
function groupByPartner(items: PendingItem[]) {
    const groups = new Map<string, PendingItem[]>();
    for (const item of items) groups.set(item.partnerId, [...(groups.get(item.partnerId) ?? []), item]);
    return [...groups.values()].map((group) => {
        const totalCost = group.reduce((sum, item) => sum + lineCost(item), 0);
        const wht = group.reduce((sum, item) => sum + (item.summary?.wht ?? 0), 0);
        return {
            partnerId: group[0]!.partnerId,
            partner: group[0]!.partnerName,
            itemCount: group.length,
            totalCost,
            wht,
            totalNetCost: totalCost - wht,
            items: group.map((item) => ({
                orderItemId: item.orderItemId,
                orderNo: item.orderNo,
                name: item.name,
                variant: item.variantKey,
                qty: item.qty,
                cost: item.cost,
            })),
        };
    });
}

const createPayout = {
    name: 'createPayout',
    title: 'Create Payout',
    description: 'Create payouts for sold partner items, one payout per partner, in AWAITING_APPROVE status. '
        + 'Only items of COMPLETED, paid orders that are not in a payout yet can be included; find them with getPendingPayouts (status COMPLETED). '
        + 'No money moves: the payout still has to be approved with approvePayouts. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: CreatePayoutInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const denied = await requirePayoutRole(ctx);
        if (denied) return denied;

        const ids = [...new Set(args.orderItemIds)];
        const { found, response } = await loadEligibleItems(ids, ctx);
        if (!found) return backendError('fetching pending payouts', response);

        const missing = ids.filter((id) => !found.has(id));
        if (missing.length) {
            return refusal(`These order items cannot be paid out: ${missing.join(', ')}. `
                + 'Only partner items of COMPLETED orders that are not in a payout yet are allowed; '
                + 'they may already be in a payout, or their order is not completed or was cancelled. Nothing was created.');
        }
        const unpaid = ids.map((id) => found.get(id)!).filter((item) => item.payment?.status !== 'PAID');
        if (unpaid.length) {
            return refusal(`These order items are from orders that are not PAID: ${unpaid.map((item) => `${item.orderNo} (${item.payment?.status ?? 'no payment'})`).join(', ')}. Nothing was created.`);
        }

        const payouts = groupByPartner(ids.map((id) => found.get(id)!));
        const total = payouts.reduce((sum, payout) => sum + payout.totalNetCost, 0);

        if (!args.confirm) {
            return confirmationPreview(
                `This will create ${payouts.length} payout(s) awaiting approval, for ${ids.length} item(s), totalling ${total} to pay out `
                + `(${payouts.map((payout) => `${payout.partner ?? payout.partnerId}: ${payout.totalNetCost}`).join(', ')}).`,
                { payouts, payoutPeriodDate: args.payoutPeriodDate ?? null });
        }

        // One request per partner: the backend numbers payouts by counting existing ones outside its
        // transaction, so two partners in one request get the same code and the whole request fails
        const created: { partner: string | null | undefined; _id: string; code: string; status: string; totalNetCost: number }[] = [];
        for (const payout of payouts) {
            const result = await fetchBackendService('/payout/create', new URLSearchParams(), {
                method: 'POST',
                body: JSON.stringify({
                    orderItemIds: payout.items.map((item) => item.orderItemId),
                    ...(args.payoutPeriodDate ? { payoutPeriodDate: args.payoutPeriodDate } : {}),
                }),
            }, ctx);
            if (!result.ok) {
                const error = await backendError(`creating the payout for ${payout.partner ?? payout.partnerId}`, result);
                const done = created.length ? ` These payouts were already created: ${created.map((p) => `${p.code} (${p.partner})`).join(', ')}.` : ' No payouts were created.';
                return refusal(error.content[0]!.text + done);
            }
            const { data } = CreateResponseSchema.parse(await result.json());
            created.push(...data.map((p) => ({ ...p, partner: payout.partner, totalNetCost: payout.totalNetCost })));
        }

        const output = { success: true, payouts: created, totalNetCost: total };
        return {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
        };
    }
}

export { createPayout };
