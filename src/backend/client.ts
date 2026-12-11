import { config } from '@/config.js';
import * as tokenUtils from '@/utils/token.js';

const cachedTokens: Record<string, { accessToken: string; expiresAt: number }> = {};

export async function fetchServiceAccessToken (userId: string, role: string, site?: string) {
    const token = await tokenUtils.generateServiceToken(userId, role, site);
    const response = await fetch(`${config.BACKEND_URL}/token/mcp`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        }
    });
    if (!response.ok) {
        throw new Error(`Failed to fetch service access token: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as { success: boolean; accessToken: string };
    const accessToken = data.accessToken;

    const expiresAt = tokenUtils.getJwtExpiration(accessToken) || 0;
    cachedTokens[userId] = { accessToken, expiresAt };
    return accessToken;
}

export async function getServiceAccessToken(userId: string, role: string, site?: string) {
    if (cachedTokens[userId]) {
        const { accessToken, expiresAt } = cachedTokens[userId];
        if (expiresAt + 10_000 > Date.now()) { // Token is still valid (with a 10-second buffer)
            return accessToken;
        }
    }
    return await fetchServiceAccessToken(userId, role, site);
}

export async function fetchBackendService(path: string, params: URLSearchParams, options: RequestInit = {}, ctx :{userId: string, role: string, site?: string}) {
    const accessToken = await getServiceAccessToken(ctx.userId, ctx.role, ctx.site);
    return await fetch(`${config.BACKEND_URL}${path}?${params.toString()}`, {
        ...options,
        headers: {
            ...options.headers,
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
        }
    });
}