import { requireWriteScope } from "@/tools/write-guard.js";
import { McpServer } from "@modelcontextprotocol/server";

export function buildMcpServer(tools: Tool[]): McpServer {
    const server = new McpServer({ name: "EcommChatbot", version: "1.0.0" });
    registerTools(server, tools);
    return server;
}

function registerTools(server: McpServer, tools: Tool[]) {
    for (const tool of tools) {
        server.registerTool(
            tool.name,
            {
                title: tool.title,
                description: tool.description,
                inputSchema: tool.inputSchema,
                ...(tool.annotations ? { annotations: tool.annotations } : {}),
            },
            withScopeCheck(tool)
        );
    }
}

// Any tool not marked read-only needs the 'write' scope. Checking it here rather than in each
// tool means a new write tool cannot forget it, and a tool that leaves out its annotations
// is treated as a write tool.
function withScopeCheck(tool: Tool): Tool['handler'] {
    if (tool.annotations?.readOnlyHint === true) return tool.handler;
    return async (args, extra) => requireWriteScope(extra) ?? tool.handler(args, extra);
}

// Hints for the chat client, e.g. to ask the user before running a destructive tool.
// readOnlyHint also decides whether the 'write' scope is required (see withScopeCheck).
export type ToolAnnotations = {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
};

export type Tool = {
    name: string;
    title: string;
    description: string;
    inputSchema: any;
    annotations?: ToolAnnotations;
    handler: (_args: any, extra: any) => Promise<any>;
}
