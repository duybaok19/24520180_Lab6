import { describe, expect, it, vi } from 'vitest';
import { createGeminiClient, createGeminiClientFromEnv, GeminiError, type InteractionsLike } from './geminiClient.js';

function fakeInteractions(response: unknown) {
  const create = vi.fn(async (_params: Record<string, unknown>) => response);
  return { interactions: { create } as unknown as InteractionsLike, create };
}

const tools = [{ type: 'function' as const, name: 'scan_env_secrets', description: 'Scan', parameters: { type: 'object' as const, properties: {} } }];

describe('createGeminiClient', () => {
  it('sends a snake_case Interactions API request', async () => {
    const { interactions, create } = fakeInteractions({ id: 'i1', status: 'completed', steps: [] });
    await createGeminiClient({ interactions }).generate({ model: 'gemini-test', system: 'Be careful', input: 'Hello', tools });
    expect(create).toHaveBeenCalledWith({
      model: 'gemini-test',
      system_instruction: 'Be careful',
      input: 'Hello',
      tools,
      store: true,
    });
  });

  it('continues an interaction with previous_interaction_id', async () => {
    const { interactions, create } = fakeInteractions({ id: 'i2', status: 'completed', steps: [] });
    const input = [{ type: 'function_result' as const, call_id: 'c1', name: 'scan_env_secrets', result: 'ok' }];
    await createGeminiClient({ interactions }).generate({ model: 'm', system: 's', input, tools, previousInteractionId: 'i1' });
    expect(create.mock.calls[0]?.[0]).toMatchObject({ previous_interaction_id: 'i1', input });
  });

  it('omits the tools field when there are none', async () => {
    const { interactions, create } = fakeInteractions({ id: 'i1', status: 'completed', steps: [] });
    await createGeminiClient({ interactions }).generate({ model: 'm', system: 's', input: 'x', tools: [] });
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('tools');
  });

  it('maps function_call steps and model_output text from the response', async () => {
    const { interactions } = fakeInteractions({
      id: 'i9',
      status: 'requires_action',
      steps: [
        { type: 'model_output', content: [{ type: 'text', text: 'Looking.' }, { type: 'image', data: 'zzz' }, { type: 'text', text: 'Again.' }] },
        { type: 'function_call', id: 'c1', name: 'scan_env_secrets', arguments: { a: 1 } },
        { type: 'thought', summary: 'ignored' },
      ],
    });
    const turn = await createGeminiClient({ interactions }).generate({ model: 'm', system: 's', input: 'x', tools });
    expect(turn).toEqual({ id: 'i9', text: 'Looking.\nAgain.', functionCalls: [{ id: 'c1', name: 'scan_env_secrets', arguments: { a: 1 } }] });
  });

  it('leaves text undefined when there is no model text', async () => {
    const { interactions } = fakeInteractions({ id: 'i1', status: 'completed', steps: [{ type: 'function_call', id: 'c', name: 'n', arguments: {} }] });
    const turn = await createGeminiClient({ interactions }).generate({ model: 'm', system: 's', input: 'x', tools });
    expect(turn.text).toBeUndefined();
  });

  it('copes with a response that has no steps', async () => {
    const { interactions } = fakeInteractions({ id: 'i1', status: 'completed' });
    expect(await createGeminiClient({ interactions }).generate({ model: 'm', system: 's', input: 'x', tools })).toEqual({ id: 'i1', functionCalls: [] });
  });

  it('wraps SDK failures in a GeminiError that carries no details (the message may contain a key)', async () => {
    const create = vi.fn(async () => {
      throw new Error('403 API key AIzaSyFAKEKEY-not-real is invalid');
    });
    const client = createGeminiClient({ interactions: { create } as unknown as InteractionsLike });
    const failure = await client.generate({ model: 'm', system: 's', input: 'x', tools }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(GeminiError);
    expect((failure as Error).message).toBe('Gemini request failed');
    expect(String((failure as Error).stack)).not.toContain('AIzaSy');
    expect((failure as Error).cause).toBeUndefined();
  });

  it('ignores function_call steps without an id or name, and non-text content', async () => {
    const { interactions } = fakeInteractions({
      id: 'i1',
      status: 'requires_action',
      steps: [
        { type: 'function_call', name: 'no_id', arguments: {} },
        { type: 'function_call', id: 'c2', arguments: {} },
        { type: 'function_call', id: 'c3', name: 'no_args' },
        { type: 'model_output', content: [{ type: 'image', text: 'must not appear' }, { type: 'text', text: 'only this' }] },
      ],
    });
    const turn = await createGeminiClient({ interactions }).generate({ model: 'm', system: 's', input: 'x', tools });
    expect(turn.functionCalls).toEqual([{ id: 'c3', name: 'no_args', arguments: {} }]);
    expect(turn.text).toBe('only this');
  });
});

describe('createGeminiClientFromEnv', () => {
  it('needs GEMINI_API_KEY and names the variable (never a value) when it is missing or empty', () => {
    expect(() => createGeminiClientFromEnv({})).toThrow('Missing environment variable GEMINI_API_KEY');
    expect(() => createGeminiClientFromEnv({ GEMINI_API_KEY: '' })).toThrow('Missing environment variable GEMINI_API_KEY');
  });

  it('builds a client without making any network call when a key is set', () => {
    const client = createGeminiClientFromEnv({ GEMINI_API_KEY: 'placeholder-not-a-real-key' });
    expect(typeof client.generate).toBe('function');
  });
});
