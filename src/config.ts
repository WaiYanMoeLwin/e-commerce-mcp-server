import { z } from "zod";

const Env = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().default(3000),
    MCP_RESOURCE: z.url(),
    MCP_SECRET: z.string().min(32, "MCP_SECRET must be at least 32 characters long"),
    AUTH_ISSUER: z.url(),
    AUTH_JWKS_URL: z.url().optional(),
    SERVICE_ISSUER: z.string().default(""),
    BACKEND_URL: z.url(),
    BACKEND_SERVICE_TOKEN: z.string().min(32, "BACKEND_SERVICE_TOKEN must be at least 32 characters long"),
    USER_ID: z.string().optional(),
    USER_ROLE: z.string().optional(),
});

const parsed = Env.safeParse(process.env);

if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
    process.exit(1);
}

export const config = parsed.data;