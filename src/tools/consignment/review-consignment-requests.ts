import { fetchProfile } from '@/backend/profile.js';
import { ConsignmentIdsSchema, consignmentSummary, currentStatuses, loadConsignments, postConsignmentStatus } from '@/tools/consignment/consignment-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

// Same roles the backend allows to change consignment status, without partners,
// who may not approve or reject their own requests
const REVIEW_ROLES = ['PRIMARY_ADMIN', 'ADMIN', 'DIRECTOR', 'MANAGER'];

const ReviewConsignmentRequestsInputSchema = z.object({
    consignmentItemIds: ConsignmentIdsSchema,
    decision: z.enum(['APPROVE', 'REJECT']),
    rejectTopic: z.string().min(1).optional().describe('Required to reject: short reason the partner sees'),
    rejectDescription: z.string().min(1).optional().describe('Required to reject: details for the partner'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof ReviewConsignmentRequestsInputSchema>;

const reviewConsignmentRequests = {
    name: 'reviewConsignmentRequests',
    title: 'Review Consignment Requests',
    description: 'First review of partner consignment requests that are AWAITING_APPROVE. '
        + 'APPROVE moves them to AWAITING_SHIPMENT, asking the partner to send the goods. REJECT closes them with a reason the partner sees. '
        + 'This does not receive the goods or create the product: the final approval, after the goods arrive, is done in the admin website. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: ReviewConsignmentRequestsInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        const approve = args.decision === 'APPROVE';
        if (!approve && (!args.rejectTopic || !args.rejectDescription)) {
            return refusal('To reject, give both rejectTopic and rejectDescription; the partner is shown them.');
        }

        const { profile, response } = await fetchProfile(ctx);
        if (!profile) return backendError('checking your account', response);
        if (profile.isActive === false || !REVIEW_ROLES.includes(profile.role)) {
            return refusal(`Your account (${profile.role}) is not allowed to approve or reject consignment requests.`);
        }

        const { items, error } = await loadConsignments(args.consignmentItemIds, ['AWAITING_APPROVE'], approve ? 'approve' : 'reject', ctx);
        if (error) return error;

        const status = approve ? 'AWAITING_SHIPMENT' : 'REJECTED';
        const label = items.map((item) => item.requestNo).join(', ');

        if (!args.confirm) {
            return confirmationPreview(approve
                ? `This will approve ${items.length} consignment request(s) (${label}) and ask the partner to ship the goods. They are not added to stock until the final approval in the admin website.`
                : `This will reject ${items.length} consignment request(s) (${label}). The partner sees the reason. This cannot be undone.`,
                {
                    requests: items.map(consignmentSummary),
                    status: { from: 'AWAITING_APPROVE', to: status },
                    ...(approve ? {} : { rejectTopic: args.rejectTopic, rejectDescription: args.rejectDescription }),
                });
        }

        const ids = items.map((item) => item._id);
        const result = await postConsignmentStatus(approve
            ? { ids, status }
            : { ids, status, rejectTopic: args.rejectTopic, rejectDescription: args.rejectDescription }, ctx);
        if (!result.ok) return backendError(`${approve ? 'approving' : 'rejecting'} ${label}`, result);

        const data = { success: true, decision: args.decision, requests: await currentStatuses(ids, ctx) };
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { reviewConsignmentRequests };
