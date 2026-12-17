import { config } from '@/config.js';
import { buildMcpServer } from '@/mcp/server.js';
import { tools } from '@/tools/registry.js';
import { getDownload } from '@/utils/downloads.js';
import logger from '@/utils/logger.js';
import tokenUtils from '@/utils/token.js';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import Fastify from 'fastify';
import { authorizationServerError } from './utils/server.js';

const app = Fastify({ logger: false });

app.get('/', async (_req, reply) => {
  reply.send({ message: 'EcommChatbot MCP Server is running.' });
});

app.get('/.well-known/oauth-protected-resource', async (_req, reply) => {
    const meta = {
        resource: `${config.MCP_RESOURCE}/mcp`,
        authorization_servers: [`${config.AUTH_ISSUER}`],
        scopes_supported: ['read', 'write'],
    }
    reply.send(meta)
})

app.get('/.well-known/oauth-authorization-server', async (_req, reply) => {
    return await fetch(`${config.AUTH_ISSUER}/.well-known/oauth-authorization-server`)
})

app.addHook('onRequest', async (req, reply) => {
    try {
        logger.info(`Incoming request: ${req.method} ${req.url}`);
        if (req.method !== 'POST' || !req.url.startsWith('/mcp')) return;
        const authHeader = req.headers['authorization'];
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            authorizationServerError(reply);
            return;
        }
        const token = authHeader.replace('Bearer ', '').trim();

        const payload = await tokenUtils.verifyAccessToken(token);
        logger.info(`JWT payload: ${JSON.stringify(payload)}`);

        if (!payload) {
            authorizationServerError(reply);
            return;
        }

        (req.raw as any).auth = {
            token,
            extra: {
                userId: payload.sub,
                role: payload.role,
                site: payload.site || undefined,
                // OAuth scopes are a space-separated string; write tools require 'write'
                scopes: typeof payload.scope === 'string' ? payload.scope.split(' ').filter(Boolean) : [],
            },
        }
    } catch (error) {
        logger.error(`Error in authentication: ${error}`);
        authorizationServerError(reply);
    }
})

app.addHook('onResponse', async (req, reply) => {
    logger.info(`Response sent for request: ${req.method} ${req.url} with status code: ${reply.statusCode}`);
})

app.post('/mcp', async (req, reply) => {
  reply.hijack();
  const mcpHandler = toNodeHandler(createMcpHandler(() => buildMcpServer(tools)));
  try {
    await mcpHandler(req.raw as any, reply.raw, req.body);
  } catch (error) {
    logger.error(`Error in MCP handler: ${error}`);
    reply.code(500).send({ error: 'Internal Server Error' });
  }
});

app.get<{ Params: { id: string } }>('/downloads/:id', async (req, reply) => {
    const file = getDownload(req.params.id);
    if (!file) {
        return reply.code(404).send({ error: 'Download not found or expired' });
    }
    return reply
        .type(file.contentType)
        .header('Content-Disposition', `attachment; filename="${file.filename}"`)
        .header('Cache-Control', 'no-store')
        .send(file.data);
});

// No server-initiated streams or sessions in stateless mode
const methodNotAllowed = async (_req: unknown, reply: any) =>
  reply.code(405).send({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed.' },
    id: null,
  });
app.get('/mcp', methodNotAllowed);
app.delete('/mcp', methodNotAllowed);

const address = await app.listen({ port: 3000, host: '0.0.0.0' });
logger.info(`Server is running on ${address}`);