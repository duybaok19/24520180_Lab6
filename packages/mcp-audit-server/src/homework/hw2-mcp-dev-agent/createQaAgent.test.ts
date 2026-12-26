import { tool } from 'ai';
import type { ModelMessage, ToolApprovalResponse } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { MAX_AGENT_STEPS } from '../../exercises/ex2-2-agent-loop/agentPolicy.js';
import { createQaAgent } from './createQaAgent.js';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

function toolCall(id: string, toolName: string, input: object) {
  return {
    content: [{ type: 'tool-call' as const, toolCallId: id, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls' as const, raw: undefined },
    usage,
    warnings: [],
  };
}

function finalText(text: string) {
  return {
    content: [{ type: 'text' as const, text }],
    finishReason: { unified: 'stop' as const, raw: undefined },
    usage,
    warnings: [],
  };
}

function makeTools() {
  const scan = vi.fn(async () => 'clean');
  const audit = vi.fn(async ({ url }: { url: string }) => `audited ${url}`);
  const patch = vi.fn(async ({ path }: { path: string }) => `patched ${path}`);
  const unknown = vi.fn(async () => 'ran');
  const tools = {
    scan_env_secrets: tool({ description: 'scan', inputSchema: z.object({}), execute: scan }),
    audit_wcag_route: tool({ description: 'audit', inputSchema: z.object({ url: z.string() }), execute: audit }),
    propose_a11y_patch: tool({ description: 'patch', inputSchema: z.object({ path: z.string() }), execute: patch }),
    surprise_tool: tool({ description: 'not in the policy', inputSchema: z.object({}), execute: unknown }),
  };
  return { tools, scan, audit, patch, unknown };
}

function scripted(...replies: ReturnType<typeof toolCall>[]) {
  const queue = [...replies];
  return new MockLanguageModelV4({ doGenerate: async () => queue.shift() ?? finalText('done') });
}

describe('createQaAgent', () => {
  it('runs scan_env_secrets and audit_wcag_route without asking', async () => {
    const { tools, scan, audit } = makeTools();
    const model = scripted(toolCall('c1', 'scan_env_secrets', {}), toolCall('c2', 'audit_wcag_route', { url: 'http://localhost:5173/' }));
    const result = await createQaAgent({ model, tools }).generate({ prompt: 'check the app' });
    expect(scan).toHaveBeenCalledOnce();
    expect(audit).toHaveBeenCalledWith({ url: 'http://localhost:5173/' }, expect.anything());
    expect(result.text).toBe('done');
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(false);
  });

  it('does not run propose_a11y_patch until a human approves it', async () => {
    const { tools, patch } = makeTools();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCall('p1', 'propose_a11y_patch', { path: 'src/A.tsx' }) });
    const result = await createQaAgent({ model, tools }).generate({ prompt: 'fix it' });
    expect(patch).not.toHaveBeenCalled();
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(true);
  });

  it('also asks before running a tool it has never heard of', async () => {
    const { tools, unknown } = makeTools();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCall('u1', 'surprise_tool', {}) });
    const result = await createQaAgent({ model, tools }).generate({ prompt: 'surprise me' });
    expect(unknown).not.toHaveBeenCalled();
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(true);
  });

  async function continueWith(approved: boolean) {
    const { tools, patch } = makeTools();
    const model = scripted(toolCall('p1', 'propose_a11y_patch', { path: 'src/A.tsx' }));
    const agent = createQaAgent({ model, tools });
    const messages: ModelMessage[] = [{ role: 'user', content: 'fix it' }];
    const first = await agent.generate({ messages });
    messages.push(...first.responseMessages);
    const responses: ToolApprovalResponse[] = [];
    for (const part of first.content) {
      if (part.type === 'tool-approval-request' && !part.isAutomatic) {
        responses.push({ type: 'tool-approval-response', approvalId: part.approvalId, approved });
      }
    }
    messages.push({ role: 'tool', content: responses });
    await agent.generate({ messages });
    return patch;
  }

  it('runs the patch tool once after approval', async () => {
    expect(await continueWith(true)).toHaveBeenCalledOnce();
  });

  it('never runs the patch tool after a denial', async () => {
    expect(await continueWith(false)).not.toHaveBeenCalled();
  });

  it('stops a model that loops on read only tools at exactly 15 steps', async () => {
    const { tools, scan } = makeTools();
    let n = 0;
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCall(`c-${n++}`, 'scan_env_secrets', {}) });
    const result = await createQaAgent({ model, tools }).generate({ prompt: 'loop' });
    expect(result.steps).toHaveLength(MAX_AGENT_STEPS);
    expect(scan).toHaveBeenCalledTimes(MAX_AGENT_STEPS);
  });
});
