import { config } from '@/config.js';
import logger from '@/utils/logger.js';
import { randomUUID } from 'crypto';
import { SignJWT, importPKCS8 } from 'jose';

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

export const verifyJWK = async (jwt: string, jwk: any) => {
    try {
        const { importJWK, jwtVerify } = await import('jose');
        const key = await importJWK(jwk, 'ES384');
        const { payload } = await jwtVerify(jwt, key);
        if (!payload.sub || !payload.role) {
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
    verifyJWK,
}