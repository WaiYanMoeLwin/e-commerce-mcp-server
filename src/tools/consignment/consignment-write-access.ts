import { fetchBackendService } from '@/backend/client.js';
import { ConsignmentItemDetailsSchema } from '@/tools/consignment/consignment-schema.js';
import { backendError, refusal } from '@/tools/write-guard.js';
import { z } from 'zod';

export type ConsignmentDetails = z.infer<typeof ConsignmentItemDetailsSchema>;

// At most 20 per call, so the preview stays short enough to read
export const ConsignmentIdsSchema = z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(20)
    .describe('One or more consignment request _id values from getConsignmentItems (not the requestNo), at most 20');

const DetailResponseSchema = z.object({ data: ConsignmentItemDetailsSchema });

type LoadResult = { items: ConsignmentDetails[]; error?: never } | { items?: never; error: ReturnType<typeof refusal> };

// Loads every request, failing if any is missing or not in one of the allowed statuses,
// so a call never changes only some of the requests it was given
export async function loadConsignments(ids: string[], allowedStatuses: string[], action: string, ctx: any): Promise<LoadResult> {
    const uniqueIds = [...new Set(ids)];
    const responses = await Promise.all(uniqueIds.map((id) =>
        fetchBackendService(`/consignment-item/${id}`, new URLSearchParams(), { method: 'GET' }, ctx)));

    const items: ConsignmentDetails[] = [];
    for (const [index, response] of responses.entries()) {
        if (!response.ok) {
            return { error: await backendError(`fetching consignment request ${uniqueIds[index]}`, response) };
        }
        items.push(DetailResponseSchema.parse(await response.json()).data);
    }

    const wrong = items.filter((item) => !allowedStatuses.includes(item.status));
    if (wrong.length) {
        return {
            error: refusal(`Cannot ${action}: ${wrong.map((item) => `${item.requestNo} is ${item.status}`).join(', ')}. `
                + `Only requests that are ${allowedStatuses.join(' or ')} can be changed this way. Nothing was changed.`),
        };
    }
    return { items };
}

// What the preview shows about each request
export function consignmentSummary(item: ConsignmentDetails) {
    const variants = item.item.variants ?? [];
    return {
        id: item._id,
        requestNo: item.requestNo,
        type: item.type,
        status: item.status,
        partner: item.partner?.partnerName ?? item.partner?.contactName,
        item: item.item.nameTh ?? item.item.nameEn,
        variants: variants.map((v) => ({
            variant: [v.axis1Th ?? v.axis1En, v.axis2Th ?? v.axis2En].filter(Boolean).join(' / ') || null,
            quantity: v.quantity,
            price: v.price,
        })),
        totalQuantity: variants.reduce((sum, v) => sum + (v.quantity ?? 0), 0),
    };
}

export async function postConsignmentStatus(body: Record<string, unknown>, ctx: any) {
    return fetchBackendService('/consignment-item/status', new URLSearchParams(), {
        method: 'POST',
        body: JSON.stringify(body),
    }, ctx);
}

// Reads the requests back so the reply reflects what was actually saved
export async function currentStatuses(ids: string[], ctx: any) {
    const results = await Promise.all([...new Set(ids)].map(async (id) => {
        const response = await fetchBackendService(`/consignment-item/${id}`, new URLSearchParams(), { method: 'GET' }, ctx);
        if (!response.ok) return { id, status: 'unknown' };
        const { data } = DetailResponseSchema.parse(await response.json());
        return { id, requestNo: data.requestNo, status: data.status };
    }));
    return results;
}
