import { describe, expect, it } from 'vitest';
import { buildToolApproval, MAX_AGENT_STEPS } from './agentPolicy.js';

describe('agentPolicy', () => {
  it('caps the loop at 15 steps', () => {
    expect(MAX_AGENT_STEPS).toBe(15);
  });

  it('requires approval for every tool that is not declared read only', () => {
    const approval = buildToolApproval(['check_env_leaks', 'propose_a11y_patch', 'forgotten_tool'], ['check_env_leaks']);
    expect(approval).toEqual({
      propose_a11y_patch: 'user-approval',
      forgotten_tool: 'user-approval',
    });
  });

  it('returns an empty map when every tool is read only', () => {
    expect(buildToolApproval(['a', 'b'], ['a', 'b'])).toEqual({});
  });
});
