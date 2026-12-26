import { describe, expect, it } from 'vitest';
import { toGeminiTools, type McpToolDescriptor } from './geminiTools.js';

const readOnly = { readOnlyHint: true };

function tool(overrides: Partial<McpToolDescriptor> = {}): McpToolDescriptor {
  return {
    name: 'audit_wcag_route',
    description: 'Audit a route',
    inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    annotations: readOnly,
    ...overrides,
  };
}

describe('toGeminiTools', () => {
  it('turns an MCP tool into a snake_case function declaration', () => {
    const { declarations, skipped } = toGeminiTools([tool()]);
    expect(skipped).toEqual([]);
    expect(declarations).toEqual([
      {
        type: 'function',
        name: 'audit_wcag_route',
        description: 'Audit a route',
        parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
      },
    ]);
  });

  it('strips $schema and additionalProperties at every depth', () => {
    const { declarations } = toGeminiTools([
      tool({
        inputSchema: {
          $schema: 'https://json-schema.org/draft/2020-12/schema',
          type: 'object',
          additionalProperties: false,
          properties: {
            filter: { type: 'object', additionalProperties: false, properties: { max_items: { type: 'integer' } } },
            tags: { type: 'array', items: { type: 'object', additionalProperties: true, properties: { tag_name: { type: 'string' } } } },
          },
        },
      }),
    ]);
    expect(JSON.stringify(declarations[0]?.parameters)).not.toMatch(/\$schema|additionalProperties/);
    expect(declarations[0]?.parameters).toMatchObject({ properties: { filter: { properties: { max_items: { type: 'integer' } } } } });
  });

  it('gives a tool without parameters an empty object schema, and an empty description when missing', () => {
    const { declarations } = toGeminiTools([tool({ inputSchema: { type: 'object' }, description: undefined })]);
    expect(declarations[0]?.description).toBe('');
    expect(declarations[0]?.parameters).toStrictEqual({ type: 'object', properties: {} });
  });

  it('cleans schemas that sit inside arrays such as anyOf', () => {
    const { declarations } = toGeminiTools([
      tool({
        inputSchema: {
          type: 'object',
          properties: { value: { anyOf: [{ type: 'object', additionalProperties: false, properties: { a_b: { type: 'string' } } }, { type: 'string' }] } },
        },
      }),
    ]);
    expect(JSON.stringify(declarations[0]?.parameters)).not.toContain('additionalProperties');
    expect(JSON.stringify(declarations[0]?.parameters)).toContain('a_b');
  });

  it('only lets read-only tools through (the reviewer must never be able to write)', () => {
    const { declarations, skipped } = toGeminiTools([
      tool({ name: 'read_things' }),
      tool({ name: 'write_things', annotations: { readOnlyHint: false } }),
      tool({ name: 'unmarked_things', annotations: undefined }),
    ]);
    expect(declarations.map((d) => d.name)).toEqual(['read_things']);
    expect(skipped).toEqual([
      { name: 'write_things', reason: 'not_read_only' },
      { name: 'unmarked_things', reason: 'not_read_only' },
    ]);
  });

  it.each(['scanEnv', 'scan-env', 'Scan', '1scan', 'scan env', '', 'a'.repeat(65)])('skips the tool name %j (not snake_case)', (name) => {
    const { declarations, skipped } = toGeminiTools([tool({ name })]);
    expect(declarations).toEqual([]);
    expect(skipped).toEqual([{ name, reason: 'invalid_name' }]);
  });

  it('accepts a 64 character snake_case name', () => {
    expect(toGeminiTools([tool({ name: 'a'.repeat(64) })]).declarations).toHaveLength(1);
  });

  it('skips a tool with a parameter name that is not snake_case, at any depth', () => {
    for (const properties of [{ fileName: { type: 'string' } }, { ok_name: { type: 'object', properties: { badKey: { type: 'string' } } } }]) {
      const { declarations, skipped } = toGeminiTools([tool({ inputSchema: { type: 'object', properties } })]);
      expect(declarations).toEqual([]);
      expect(skipped).toEqual([{ name: 'audit_wcag_route', reason: 'invalid_parameter_name' }]);
    }
  });

  it('does not modify the schemas it was given', () => {
    const input = tool({ inputSchema: { $schema: 'x', type: 'object', additionalProperties: false, properties: {} } });
    const before = JSON.stringify(input);
    toGeminiTools([input]);
    expect(JSON.stringify(input)).toBe(before);
  });
});
