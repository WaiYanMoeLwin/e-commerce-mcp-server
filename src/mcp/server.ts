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
            },
            tool.handler
        );
    }
}

export type Tool = {
    name: string;
    title: string;
    description: string;
    inputSchema: any;
    handler: (_args: any, extra: any) => Promise<any>;
}
