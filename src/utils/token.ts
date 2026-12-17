import { config } from '@/config.js';
import logger from '@/utils/logger.js';
import { randomUUID } from 'crypto';
import { SignJWT, createRemoteJWKSet, importPKCS8, jwtVerify } from 'jose';

const privateKey = await importPKCS8(config.BACKEND_SERVICE_TOKEN, 'EdDSA');

export const generateServiceToken = async (userId: string, role: string, site?: string) => {
    const payload = {
        sub: userId,
        role: role,
        site: site || undefined,
    };
    

    const jwt = await new SignJWT(payload)
        .setProtectedHeader({ alg: 'EdDSA' })
        .setIssuer(config.SERVICE_ISSUER)
        .setIssuedAt()
        .setExpirationTime('100s')
        .setJti(randomUUID())
        .sign(privateKey);

    return jwt;
}

export const getJwtExpiration = (jwt: string): number | null => {
    try {
        const parts = jwt.split('.');
        if (parts.length !== 3) {
            return null;
        }

        const payload = JSON.parse(Buffer.from(parts[1]!, 'base64').toString('utf-8'));
        return payload.exp * 1000 || null; // Convert to milliseconds
    } catch {
        logger.error('Invalid JWT format');
        throw new Error('Invalid JWT format');
    }
}

// Created once: jose caches the key set and refetches it when a token's key is not in it
const jwks = createRemoteJWKSet(new URL(config.AUTH_JWKS_URL ?? `${config.AUTH_ISSUER}/api/v1/oauth2/jwks`));

export const verifyAccessToken = async (jwt: string) => {
    try {
        // Only accept tokens our auth server issued for this MCP server
        const { payload } = await jwtVerify(jwt, jwks, {
            issuer: config.AUTH_ISSUER,
            audience: `${config.MCP_RESOURCE}/mcp`,
            algorithms: ['ES384'],
        });
        if (!payload.sub || typeof payload.role !== 'string') {
            logger.error('JWT payload missing required fields');
            return false;
        }
        return payload;
    } catch (error: any) {
        logger.error('JWT verification failed:' + error.toString());
        return false;
    }
}

export default {
    generateServiceToken,
    getJwtExpiration,
    verifyAccessToken,
}