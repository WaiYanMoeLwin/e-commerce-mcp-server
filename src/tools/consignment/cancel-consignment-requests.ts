import { ConsignmentIdsSchema, consignmentSummary, currentStatuses, loadConsignments, postConsignmentStatus } from '@/tools/consignment/consignment-write-access.js';
import { backendError, ConfirmSchema, confirmationPreview } from '@/tools/write-guard.js';
import { z } from 'zod';

// Requests that are still in progress. DRAFT belongs to the partner, and the final states cannot change.
const CANCELLABLE = ['AWAITING_APPROVE', 'AWAITING_SHIPMENT', 'AWAITING_RECEIVE'];

const CancelConsignmentRequestsInputSchema = z.object({
    consignmentItemIds: ConsignmentIdsSchema,
    cancelTopic: z.string().min(1).describe('Short reason for cancelling'),
    cancelDescription: z.string().min(1).describe('Details about why the requests are cancelled'),
    confirm: ConfirmSchema,
});

type Args = z.infer<typeof CancelConsignmentRequestsInputSchema>;

const cancelConsignmentRequests = {
    name: 'cancelConsignmentRequests',
    title: 'Cancel Consignment Requests',
    description: 'Cancel consignment requests that are still in progress (AWAITING_APPROVE, AWAITING_SHIPMENT or AWAITING_RECEIVE). '
        + 'Partners can only cancel their own requests. Cannot be undone. '
        + 'To turn down a new request, reviewConsignmentRequests with REJECT is usually the better fit. '
        + 'The first call only returns a preview; call again with confirm: true after the user approves it.',
    inputSchema: CancelConsignmentRequestsInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    handler: async (args: Args, extra: any) => {
        const ctx = extra.http.authInfo.extra;
        // Role checks are left to the backend: staff are refused, partners only see and cancel their own requests
        const { items, error } = await loadConsignments(args.consignmentItemIds, CANCELLABLE, 'cancel', ctx);
        if (error) return error;

        const label = items.map((item) => item.requestNo).join(', ');
        if (!args.confirm) {
            const inTransit = items.filter((item) => item.status === 'AWAITING_RECEIVE').map((item) => item.requestNo);
            return confirmationPreview(`This will cancel ${items.length} consignment request(s) (${label}). This cannot be undone.`, {
                requests: items.map(consignmentSummary),
                cancelTopic: args.cancelTopic,
                cancelDescription: args.cancelDescription,
                ...(inTransit.length
                    ? { warnings: [`${inTransit.join(', ')} may already be on the way (AWAITING_RECEIVE); arrange with the partner to return the goods.`] }
                    : {}),
            });
        }

        const ids = items.map((item) => item._id);
        const result = await postConsignmentStatus({
            ids, status: 'CANCELLED', cancelTopic: args.cancelTopic, cancelDescription: args.cancelDescription,
        }, ctx);
        if (!result.ok) return backendError(`cancelling ${label}`, result);

        const data = { success: true, requests: await currentStatuses(ids, ctx) };
        return {
            content: [{ type: 'text', text: JSON.stringify(data) }],
            structuredContent: data,
        };
    }
}

export { cancelConsignmentRequests };
