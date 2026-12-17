import { fetchBackendService } from '@/backend/client.js';
import { PayoutDetailsSchema, requirePayoutRole } from '@/tools/payout/payout-schema.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

const ApprovePayoutsInputSchema = z.object({
    payoutIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(20)
        .describe('Payout _id values from getPayouts (not the code), at most 20'),
    payoutDate: z.iso.date().optional().describe('Date the partner is or was paid, YYYY-MM-DD'),
    approveNote: z.string().min(1).optional().describe('Note stored with the approval, e.g. the bank transfer reference'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof ApprovePayoutsInputSchema>;
type Payout = z.infer<typeof PayoutDetailsSchema>;

const DetailResponseSchema = z.object({ data: PayoutDetailsSchema });

const ApproveResponseSchema = z.object({
    data: z.array(z.object({
        _id: z.string().nullish(),
        code: z.string().nullish(),
        status: z.string().nullish(),
        approvedAt: z.string().nullish(),
    })),
});

const approvePayouts = {
    name: 'approvePayouts',
    title: 'Approve Payouts',
    description: 'Approve payouts that are AWAITING_APPROVE; approved payouts count as paid to the partner. '
        + 'This only records it: the bank transfer itself is made outside the system. Cannot be undone. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: ApprovePayoutsInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const denied = await requirePayoutRole(ctx);
        if (denied) return denied;

        const ids = [...new Set(args.payoutIds)];

        const payouts: Payout[] = [];
        for (const id of ids) {
            const response = await fetchBackendService(`/payout/${id}`, new URLSearchParams(), { method: 'GET' }, ctx);
            // The backend responds with 500 rather than 404 when the payout does not exist
            if (!response.ok) return backendError(`fetching payout ${id} (it may not exist)`, response);
            payouts.push(DetailResponseSchema.parse(await response.json()).data);
        }

        // The backend skips these one by one and still reports success, so refuse the whole call instead
        const wrong = payouts.filter((payout) => payout.status !== 'AWAITING_APPROVE');
        if (wrong.length) {
            return refusal(`Cannot approve: ${wrong.map((payout) => `${payout.code} is ${payout.status}`).join(', ')}. `
                + 'Only AWAITING_APPROVE payouts can be approved. Nothing was changed.');
        }

        const total = payouts.reduce((sum, payout) => sum + (payout.summary?.totalNetCost ?? 0), 0);
        const summary = payouts.map((payout) => ({
            payoutId: payout._id,
            code: payout.code,
            partner: payout.partner?.partnerName ?? payout.partner?.contactName,
            itemCount: payout.orderItem.length,
            totalCost: payout.summary?.totalCost,
            wht: payout.summary?.wht,
            totalNetCost: payout.summary?.totalNetCost,
            payoutPeriodDate: payout.payoutPeriodDate,
        }));

        if (!args.confirm) {
            return confirmationPreview(
                `This will approve ${payouts.length} payout(s) (${payouts.map((payout) => payout.code).join(', ')}) totalling ${total} to pay out. This cannot be undone.`,
                { payouts: summary, payoutDate: args.payoutDate ?? null, approveNote: args.approveNote ?? null });
        }

        const response = await fetchBackendService('/payout/approve', new URLSearchParams(), {
            method: 'POST',
            body: JSON.stringify({
                ids,
                ...(args.payoutDate ? { payoutDate: args.payoutDate } : {}),
                ...(args.approveNote ? { approveNote: args.approveNote } : {}),
            }),
        }, ctx);
        if (!response.ok) return backendError('approving payouts', response);

        const { data } = ApproveResponseSchema.parse(await response.json());
        const failed = data.filter((result) => result.status !== 'APPROVED');
        const output = {
            success: failed.length === 0,
            approved: data.filter((result) => result.status === 'APPROVED').map((result) => ({ payoutId: result._id, code: result.code, approvedAt: result.approvedAt })),
            ...(failed.length ? { notApproved: failed } : {}),
            totalNetCost: total,
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(output) }],
            structuredContent: output,
            ...(failed.length ? { isError: true } : {}),
        };
    }
}

export { approvePayouts };
