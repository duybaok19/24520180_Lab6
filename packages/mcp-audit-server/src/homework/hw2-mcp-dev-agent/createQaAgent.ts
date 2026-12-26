import type { LanguageModel, ToolSet } from 'ai';
import { createDevAgent } from '../../exercises/ex2-2-agent-loop/createDevAgent.js';

/** Chỉ hai tool này được chạy tự động. `propose_a11y_patch` và mọi tool lạ đều phải được người duyệt. */
export const QA_READ_ONLY_TOOLS = ['scan_env_secrets', 'audit_wcag_route'] as const;

export function createQaAgent({ model, tools }: { model: LanguageModel; tools: ToolSet }) {
  return createDevAgent({ model, tools, readOnlyTools: QA_READ_ONLY_TOOLS });
}
