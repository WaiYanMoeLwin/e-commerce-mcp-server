import { fetchBackendService } from '@/backend/client.js';
import { z } from 'zod';

// The token only says 'supplier'; the staff role and branch come from the backend
const ProfileResponseSchema = z.object({
    profile: z.object({
        role: z.string(),
        branchId: z.string().nullish(),
        isActive: z.boolean().nullish(),
    }),
});

export type Profile = z.infer<typeof ProfileResponseSchema>['profile'];

export async function fetchProfile(ctx: any): Promise<{ profile: Profile; response?: never } | { profile?: never; response: Response }> {
    const response = await fetchBackendService('/profile', new URLSearchParams(), { method: 'GET' }, ctx);
    if (!response.ok) return { response };
    return { profile: ProfileResponseSchema.parse(await response.json()).profile };
}
