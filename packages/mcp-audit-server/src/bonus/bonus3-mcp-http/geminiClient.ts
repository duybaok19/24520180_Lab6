import { GoogleGenAI } from '@google/genai';
import type { GeminiLike, GeminiRequest, GeminiTurn } from './geminiAgent.js';

export class GeminiError extends Error {
  constructor() {
    // Thông điệp gốc của SDK có thể chứa khóa API, nên không giữ lại (không có `cause`).
    super('Gemini request failed');
    this.name = 'GeminiError';
  }
}

/** Phần của `GoogleGenAI.interactions` mà ta dùng. */
export interface InteractionsLike {
  create(params: Record<string, unknown>): Promise<unknown>;
}

interface RawStep {
  type?: string;
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  content?: Array<{ type?: string; text?: string }>;
}

interface RawInteraction {
  id: string;
  steps?: RawStep[];
}

function toTurn(raw: RawInteraction): GeminiTurn {
  const texts: string[] = [];
  const functionCalls: GeminiTurn['functionCalls'] = [];
  for (const step of raw.steps ?? []) {
    if (step.type === 'function_call' && step.id !== undefined && step.name !== undefined) {
      functionCalls.push({ id: step.id, name: step.name, arguments: step.arguments ?? {} });
    } else if (step.type === 'model_output') {
      for (const part of step.content ?? []) {
        if (part.type === 'text' && part.text !== undefined) texts.push(part.text);
      }
    }
  }
  return { id: raw.id, ...(texts.length > 0 ? { text: texts.join('\n') } : {}), functionCalls };
}

export function createGeminiClient({ interactions }: { interactions: InteractionsLike }): GeminiLike {
  return {
    async generate(request: GeminiRequest) {
      try {
        const raw = await interactions.create({
          model: request.model,
          system_instruction: request.system,
          input: request.input,
          ...(request.tools.length > 0 ? { tools: request.tools } : {}),
          ...(request.previousInteractionId === undefined ? {} : { previous_interaction_id: request.previousInteractionId }),
          store: true,
        });
        return toTurn(raw as RawInteraction);
      } catch {
        throw new GeminiError();
      }
    },
  };
}

/** Nối với dịch vụ thật. Khóa chỉ đến từ môi trường máy chủ (GEMINI_API_KEY), không bao giờ vào mã hay log. */
export function createGeminiClientFromEnv(env: NodeJS.ProcessEnv = process.env): GeminiLike {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Missing environment variable GEMINI_API_KEY');
  const genai = new GoogleGenAI({ apiKey });
  return createGeminiClient({ interactions: genai.interactions as unknown as InteractionsLike });
}
