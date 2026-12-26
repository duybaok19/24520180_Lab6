import { describe, expect, it, vi } from 'vitest';
import { createGeminiReviewer, REVIEW_SYSTEM_PROMPT, ToolLoopLimitError, type GeminiLike, type GeminiRequest, type GeminiTurn } from './geminiAgent.js';
import type { GeminiFunctionDeclaration } from './geminiTools.js';

const tools: GeminiFunctionDeclaration[] = [
  { type: 'function', name: 'scan_env_secrets', description: 'Scan', parameters: { type: 'object', properties: {} } },
  { type: 'function', name: 'audit_wcag_route', description: 'Audit', parameters: { type: 'object', properties: { url: { type: 'string' } } } },
];

function scripted(turns: GeminiTurn[]) {
  const requests: GeminiRequest[] = [];
  let index = 0;
  const client: GeminiLike = {
    generate: vi.fn(async (request: GeminiRequest) => {
      requests.push(request);
      const turn = turns[Math.min(index, turns.length - 1)];
      index += 1;
      if (!turn) throw new Error('no scripted turn');
      return turn;
    }),
  };
  return { client, requests };
}

const call = (id: string, name: string, args: Record<string, unknown> = {}) => ({ id, name, arguments: args });

function setup(turns: GeminiTurn[], callTool = vi.fn(async (_name: string, _args: Record<string, unknown>) => 'tool output')) {
  const { client, requests } = scripted(turns);
  const reviewer = createGeminiReviewer({ client, model: 'gemini-test', tools, callTool });
  return { reviewer, requests, callTool, client };
}

describe('createGeminiReviewer', () => {
  it('returns the text of a turn that asks for no tools', async () => {
    const { reviewer, requests, callTool } = setup([{ id: 'i1', text: 'All good.', functionCalls: [] }]);
    const result = await reviewer.review('Review this PR');
    expect(result).toEqual({ text: 'All good.', toolCalls: 0 });
    expect(callTool).not.toHaveBeenCalled();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ model: 'gemini-test', input: 'Review this PR', system: REVIEW_SYSTEM_PROMPT, tools });
    expect(requests[0]?.previousInteractionId).toBeUndefined();
  });

  it('runs the requested tool and sends its result back on the same interaction', async () => {
    const { reviewer, requests, callTool } = setup([
      { id: 'i1', functionCalls: [call('c1', 'audit_wcag_route', { url: 'http://localhost:5173' })] },
      { id: 'i2', text: 'Found 2 problems.', functionCalls: [] },
    ]);
    const result = await reviewer.review('Review');
    expect(callTool).toHaveBeenCalledWith('audit_wcag_route', { url: 'http://localhost:5173' });
    expect(requests[1]?.previousInteractionId).toBe('i1');
    expect(requests[1]?.input).toEqual([{ type: 'function_result', call_id: 'c1', name: 'audit_wcag_route', result: 'tool output' }]);
    expect(result).toEqual({ text: 'Found 2 problems.', toolCalls: 1 });
  });

  it('answers several calls of one turn in order, in one request', async () => {
    const order: string[] = [];
    const callTool = vi.fn(async (name: string) => {
      order.push(name);
      return `out-${name}`;
    });
    const { reviewer, requests } = setup(
      [
        { id: 'i1', functionCalls: [call('c1', 'scan_env_secrets'), call('c2', 'audit_wcag_route', { url: 'http://localhost:5173' })] },
        { id: 'i2', text: 'done', functionCalls: [] },
      ],
      callTool,
    );
    const result = await reviewer.review('Review');
    expect(order).toEqual(['scan_env_secrets', 'audit_wcag_route']);
    expect(requests[1]?.input).toEqual([
      { type: 'function_result', call_id: 'c1', name: 'scan_env_secrets', result: 'out-scan_env_secrets' },
      { type: 'function_result', call_id: 'c2', name: 'audit_wcag_route', result: 'out-audit_wcag_route' },
    ]);
    expect(result.toolCalls).toBe(2);
  });

  it('never calls a tool that was not offered to the model, and tells the model it failed', async () => {
    const { reviewer, requests, callTool } = setup([
      { id: 'i1', functionCalls: [call('c1', 'delete_everything')] },
      { id: 'i2', text: 'ok', functionCalls: [] },
    ]);
    await reviewer.review('Review');
    expect(callTool).not.toHaveBeenCalled();
    expect(requests[1]?.input).toEqual([
      { type: 'function_result', call_id: 'c1', name: 'delete_everything', result: 'Tool is not available.', is_error: true },
    ]);
  });

  it('turns a failing tool into an error result without leaking its message', async () => {
    const callTool = vi.fn(async () => {
      throw new Error('ECONNREFUSED with token abc123');
    });
    const { reviewer, requests } = setup(
      [
        { id: 'i1', functionCalls: [call('c1', 'scan_env_secrets')] },
        { id: 'i2', text: 'could not scan', functionCalls: [] },
      ],
      callTool,
    );
    const result = await reviewer.review('Review');
    expect(JSON.stringify(requests[1]?.input)).not.toContain('abc123');
    expect(requests[1]?.input).toEqual([{ type: 'function_result', call_id: 'c1', name: 'scan_env_secrets', result: 'Tool failed.', is_error: true }]);
    expect(result.text).toBe('could not scan');
  });

  it('truncates a very long tool result', async () => {
    const callTool = vi.fn(async () => 'x'.repeat(20_000));
    const { reviewer, requests } = setup(
      [
        { id: 'i1', functionCalls: [call('c1', 'scan_env_secrets')] },
        { id: 'i2', text: 'ok', functionCalls: [] },
      ],
      callTool,
    );
    await reviewer.review('Review');
    const input = requests[1]?.input as Array<{ result: string }>;
    expect(input[0]?.result.length).toBeLessThan(8_100);
    expect(input[0]?.result.length).toBeGreaterThanOrEqual(8_000);
    expect(input[0]?.result.endsWith('[truncated]')).toBe(true);
  });

  it('keeps a result of exactly 8000 characters whole', async () => {
    const callTool = vi.fn(async () => 'y'.repeat(8_000));
    const { reviewer, requests } = setup(
      [
        { id: 'i1', functionCalls: [call('c1', 'scan_env_secrets')] },
        { id: 'i2', text: 'ok', functionCalls: [] },
      ],
      callTool,
    );
    await reviewer.review('Review');
    expect((requests[1]?.input as Array<{ result: string }>)[0]?.result).toBe('y'.repeat(8_000));
  });

  it('stops after 5 rounds of tool calls instead of looping forever', async () => {
    const { reviewer, callTool } = setup([{ id: 'loop', functionCalls: [call('c', 'scan_env_secrets')] }]);
    await expect(reviewer.review('Review')).rejects.toBeInstanceOf(ToolLoopLimitError);
    expect(callTool).toHaveBeenCalledTimes(5);
  });

  it('allows exactly 5 rounds of tool calls when the model then answers', async () => {
    const turns: GeminiTurn[] = [
      ...Array.from({ length: 5 }, (_, i) => ({ id: `i${i}`, functionCalls: [call(`c${i}`, 'scan_env_secrets')] })),
      { id: 'final', text: 'done', functionCalls: [] },
    ];
    const { reviewer } = setup(turns);
    expect(await reviewer.review('Review')).toEqual({ text: 'done', toolCalls: 5 });
  });

  it('treats non-object arguments as an empty object', async () => {
    const { reviewer, callTool } = setup([
      { id: 'i1', functionCalls: [{ id: 'c1', name: 'scan_env_secrets', arguments: 'oops' as never }] },
      { id: 'i2', text: 'ok', functionCalls: [] },
    ]);
    await reviewer.review('Review');
    expect(callTool).toHaveBeenCalledWith('scan_env_secrets', {});
  });

  it('treats array arguments as an empty object too', async () => {
    const { reviewer, callTool } = setup([
      { id: 'i1', functionCalls: [{ id: 'c1', name: 'scan_env_secrets', arguments: [1, 2] as never }] },
      { id: 'i2', text: 'ok', functionCalls: [] },
    ]);
    await reviewer.review('Review');
    expect(callTool).toHaveBeenCalledWith('scan_env_secrets', {});
  });

  it('returns an empty text when the model gives none', async () => {
    const { reviewer } = setup([{ id: 'i1', functionCalls: [] }]);
    expect((await reviewer.review('Review')).text).toBe('');
  });
});

describe('REVIEW_SYSTEM_PROMPT', () => {
  it('sets the safety rules: read-only, untrusted PR content, human sign-off, no merge', () => {
    for (const phrase of ['read-only', 'untrusted', 'human', 'never merge']) {
      expect(REVIEW_SYSTEM_PROMPT.toLowerCase()).toContain(phrase);
    }
  });
});
