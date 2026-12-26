export interface McpToolDescriptor {
  name: string;
  description?: string | undefined;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean } | undefined;
}

export interface GeminiFunctionDeclaration {
  type: 'function';
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type SkipReason = 'not_read_only' | 'invalid_name' | 'invalid_parameter_name';

export interface ToolConversion {
  declarations: GeminiFunctionDeclaration[];
  skipped: Array<{ name: string; reason: SkipReason }>;
}

const SNAKE_CASE = /^[a-z][a-z0-9_]{0,63}$/;
const UNSUPPORTED_KEYS = new Set(['$schema', 'additionalProperties']);

/** Bỏ các từ khóa mà API Gemini không nhận và báo nếu có tên tham số không phải snake_case. Không sửa bản gốc. */
function cleanSchema(schema: unknown, state: { badKey: boolean }): unknown {
  if (Array.isArray(schema)) return schema.map((item) => cleanSchema(item, state));
  if (typeof schema !== 'object' || schema === null) return schema;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (UNSUPPORTED_KEYS.has(key)) continue;
    if (key === 'properties' && typeof value === 'object' && value !== null) {
      const properties: Record<string, unknown> = {};
      for (const [propertyName, propertySchema] of Object.entries(value)) {
        if (!SNAKE_CASE.test(propertyName)) state.badKey = true;
        properties[propertyName] = cleanSchema(propertySchema, state);
      }
      output.properties = properties;
    } else {
      output[key] = cleanSchema(value, state);
    }
  }
  return output;
}

export function toGeminiTools(tools: readonly McpToolDescriptor[]): ToolConversion {
  const declarations: GeminiFunctionDeclaration[] = [];
  const skipped: ToolConversion['skipped'] = [];
  for (const tool of tools) {
    // Người đánh giá chỉ được đọc: tool không tự khai là chỉ-đọc thì không đưa cho mô hình.
    if (tool.annotations?.readOnlyHint !== true) {
      skipped.push({ name: tool.name, reason: 'not_read_only' });
      continue;
    }
    if (!SNAKE_CASE.test(tool.name)) {
      skipped.push({ name: tool.name, reason: 'invalid_name' });
      continue;
    }
    const state = { badKey: false };
    const cleaned = cleanSchema(tool.inputSchema, state) as Record<string, unknown>;
    if (state.badKey) {
      skipped.push({ name: tool.name, reason: 'invalid_parameter_name' });
      continue;
    }
    declarations.push({
      type: 'function',
      name: tool.name,
      description: tool.description ?? '',
      parameters: { ...cleaned, type: 'object', properties: cleaned.properties ?? {} },
    });
  }
  return { declarations, skipped };
}
