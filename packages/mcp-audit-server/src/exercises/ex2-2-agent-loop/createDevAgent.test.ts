import { isStepCount, tool } from 'ai';
import type { ModelMessage, ToolApprovalResponse } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { MAX_AGENT_STEPS } from './agentPolicy.js';
import { createDevAgent } from './createDevAgent.js';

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
  const readFile = vi.fn(async ({ path }: { path: string }) => `content of ${path}`);
  const writeFile = vi.fn(async ({ path }: { path: string }) => `wrote ${path}`);
  const tools = {
    read_file: tool({ description: 'read', inputSchema: z.object({ path: z.string() }), execute: readFile }),
    write_file: tool({ description: 'write', inputSchema: z.object({ path: z.string() }), execute: writeFile }),
  };
  return { tools, readFile, writeFile };
}

describe('createDevAgent', () => {
  it('stops a model that never stops calling tools at exactly 15 steps', async () => {
    const { tools, readFile } = makeTools();
    let n = 0;
    const model = new MockLanguageModelV4({
      doGenerate: async () => toolCall(`call-${n++}`, 'read_file', { path: 'a.ts' }),
    });
    const agent = createDevAgent({ model, tools, readOnlyTools: ['read_file'] });
    const result = await agent.generate({ prompt: 'loop forever' });
    expect(result.steps).toHaveLength(MAX_AGENT_STEPS);
    expect(readFile).toHaveBeenCalledTimes(MAX_AGENT_STEPS);
    expect(isStepCount).toBeTypeOf('function');
  });

  it('runs read only tools without asking for approval', async () => {
    const { tools, readFile } = makeTools();
    const replies = [toolCall('c1', 'read_file', { path: 'a.ts' }), finalText('done')];
    const model = new MockLanguageModelV4({ doGenerate: async () => replies.shift() ?? finalText('done') });
    const agent = createDevAgent({ model, tools, readOnlyTools: ['read_file'] });
    const result = await agent.generate({ prompt: 'read it' });
    expect(readFile).toHaveBeenCalledOnce();
    expect(result.text).toBe('done');
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(false);
  });

  it('does not run a mutating tool until it is approved', async () => {
    const { tools, writeFile } = makeTools();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCall('w1', 'write_file', { path: 'a.ts' }) });
    const agent = createDevAgent({ model, tools, readOnlyTools: ['read_file'] });
    const result = await agent.generate({ prompt: 'write it' });
    expect(writeFile).not.toHaveBeenCalled();
    expect(result.content.some((p) => p.type === 'tool-approval-request')).toBe(true);
  });

  async function continueWith(approved: boolean) {
    const { tools, writeFile } = makeTools();
    const replies = [toolCall('w1', 'write_file', { path: 'a.ts' }), finalText('finished')];
    const model = new MockLanguageModelV4({ doGenerate: async () => replies.shift() ?? finalText('finished') });
    const agent = createDevAgent({ model, tools, readOnlyTools: ['read_file'] });
    const messages: ModelMessage[] = [{ role: 'user', content: 'write it' }];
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
    return writeFile;
  }

  it('runs the mutating tool after it is approved', async () => {
    const writeFile = await continueWith(true);
    expect(writeFile).toHaveBeenCalledOnce();
  });

  it('never runs the mutating tool when it is denied', async () => {
    const writeFile = await continueWith(false);
    expect(writeFile).not.toHaveBeenCalled();
  });
});
