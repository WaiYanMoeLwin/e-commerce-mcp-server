import { config } from '@/config.js';
import { randomUUID } from 'crypto';

type Download = { data: Buffer; contentType: string; filename: string };

export const DOWNLOAD_TTL_MINUTES = 10;

const downloads = new Map<string, Download>();

// Anyone with the returned URL can download the file until it expires
export function createDownloadUrl(file: Download): string {
    const id = randomUUID();
    downloads.set(id, file);
    setTimeout(() => downloads.delete(id), DOWNLOAD_TTL_MINUTES * 60_000).unref();
    return new URL(`/downloads/${id}`, config.MCP_RESOURCE).toString();
}

export function getDownload(id: string): Download | undefined {
    return downloads.get(id);
}
