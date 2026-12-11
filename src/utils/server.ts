import { config } from "@/config.js";

export const authorizationServerError = (reply: any) => {
    reply.code(401).header('WWW-Authenticate', `Bearer resource_metadata="${config.MCP_RESOURCE}/.well-known/oauth-protected-resource"`)
        .send({ error: 'Unauthorized: Missing or invalid Authorization header' });
}