import { fetchProfile } from '@/backend/profile.js';
import { backendError, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

// The backend only lets these roles create and approve payouts. Checking first means
// other accounts get a clear answer instead of a preview that would fail on confirm.
const PAYOUT_WRITE_ROLES = ['PRIMARY_ADMIN', 'ADMIN'];

export async function requirePayoutRole(ctx: any) {
    const { profile, response } = await fetchProfile(ctx);
    if (!profile) return backendError('checking your account', response);
    if (profile.isActive === false || !PAYOUT_WRITE_ROLES.includes(profile.role)) {
        return refusal(`Your account (${profile.role}) is not allowed to create or approve payouts; only admins can.`);
    }
    return null;
}

// The backend returns full supplier records here, including passwords and bank details,
// so only the fields listed in these schemas may pass through
export const PartnerSchema = z.object({
    _id: z.string().nullish(),
    partnerName: z.string().nullish(),
    contactName: z.string().nullish(),
}).nullish();

export const PayoutSummarySchema = z.object({
    totalNetPrice: z.number().nullish(),
    totalCost: z.number().nullish(),
    wht: z.number().nullish(),
    totalNetCost: z.number().nullish(),
}).nullish();

export const SUMMARY_DESCRIPTION = 'In summary, totalNetCost is the amount paid to the partner (totalCost minus withholding tax, wht) and totalNetPrice is what customers paid for the items.';

export const PayoutOrderItemSchema = z.object({
    orderItemId: z.string().nullish().describe('Pass these to createPayout'),
    orderId: z.string(),
    orderNo: z.string().nullish(),
    orderDate: z.string().nullish(),
    itemId: z.string().nullish(),
    name: z.string().nullish(),
    variantKey: z.string().nullish(),
    sku: z.string().nullish(),
    qty: z.number().nullish(),
    unitPrice: z.number().nullish(),
    cost: z.number().nullish(),
    summary: PayoutSummarySchema,
});

export const PayoutSchema = z.object({
    _id: z.string(),
    code: z.string(),
    status: z.string(),
    partner: PartnerSchema,
    payoutPeriodDate: z.string().nullish(),
    payoutDate: z.string().nullish(),
    createdAt: z.string().nullish(),
    summary: PayoutSummarySchema,
});

const StaffSchema = z.object({
    firstName: z.string().nullish(),
    lastName: z.string().nullish(),
}).nullish();

export const PayoutDetailsSchema = PayoutSchema.extend({
    orderItem: z.array(PayoutOrderItemSchema),
    remark: z.string().nullish(),
    createdBy: StaffSchema,
    approvedBy: StaffSchema,
    approvedAt: z.string().nullish(),
    approveNote: z.string().nullish(),
    rejectedBy: StaffSchema,
    rejectedAt: z.string().nullish(),
    rejectTopic: z.string().nullish(),
    rejectReason: z.string().nullish(),
    cancelledBy: StaffSchema,
    cancelledAt: z.string().nullish(),
    cancelTopic: z.string().nullish(),
    cancelReason: z.string().nullish(),
});
