import { z } from 'zod';

// Shared helpers for tools that change data.
//
// The 'write' scope is checked for every tool not marked readOnlyHint in buildMcpServer,
// so write tools do not call requireWriteScope themselves. A write tool should:
//   - add `confirm: ConfirmSchema` to its input schema
//   - check the current state with the backend, then
//     `if (!args.confirm) return confirmationPreview('...', { ...current state })`
//   - only then make the change

export const ConfirmSchema = z.boolean().optional().default(false)
    .describe('Leave false on the first call to get a preview of the change. '
        + 'Set true only after showing the preview to the user and getting their explicit approval.');

// Returned instead of making the change until the call is repeated with confirm: true
export function confirmationPreview(summary: string, details?: Record<string, unknown>) {
    const data = {
        requiresConfirmation: true,
        summary,
        ...(details ? { details } : {}),
        instructions: 'Nothing has been changed. Show this summary to the user and ask them to approve it. '
            + 'If they approve, call this tool again with the same arguments and confirm set to true.',
    };
    return {
        content: [{ type: 'text', text: JSON.stringify(data) }],
        structuredContent: data,
    };
}

// A refusal the model should explain to the user, rather than retry
export function refusal(text: string) {
    return {
        content: [{ type: 'text', text }],
        isError: true,
    };
}

// The backend puts the reason for a failure in a JSON { message } body
export async function backendError(action: string, response: Response) {
    let message = '';
    try {
        const body = await response.json() as { message?: unknown };
        if (typeof body?.message === 'string') message = `: ${body.message}`;
    } catch {
        // Not JSON; the status is all there is
    }
    return refusal(`Error ${action}: ${response.status} ${response.statusText}${message}`);
}

// The user must have granted the 'write' scope when they connected the chatbot
export function requireWriteScope(extra: any) {
    const scopes: string[] = extra?.http?.authInfo?.extra?.scopes ?? [];
    if (scopes.includes('write')) return null;
    return refusal('This action needs write access, which this connection was not granted. '
        + 'The user must reconnect the chatbot and approve the "write" scope.');
}
