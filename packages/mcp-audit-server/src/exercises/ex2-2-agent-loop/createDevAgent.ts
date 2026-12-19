import { isStepCount, ToolLoopAgent } from 'ai';
import type { LanguageModel, ToolSet } from 'ai';
import { buildToolApproval, MAX_AGENT_STEPS } from './agentPolicy.js';

export type DevAgentOptions = {
  model: LanguageModel;
  tools: ToolSet;
  /** Tên các tool chỉ đọc. Tool nào không có trong danh sách này đều cần duyệt tay. */
  readOnlyTools: readonly string[];
};

export function createDevAgent({ model, tools, readOnlyTools }: DevAgentOptions) {
  return new ToolLoopAgent({
    model,
    tools,
    stopWhen: isStepCount(MAX_AGENT_STEPS),
    toolApproval: buildToolApproval(Object.keys(tools), readOnlyTools),
  });
}
