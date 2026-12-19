export const MAX_AGENT_STEPS = 15;

/** Mọi tool không được khai báo chỉ đọc đều phải chờ duyệt (mặc định an toàn). */
export function buildToolApproval(
  toolNames: readonly string[],
  readOnlyTools: readonly string[],
): Record<string, 'user-approval'> {
  const readOnly = new Set(readOnlyTools);
  const approval: Record<string, 'user-approval'> = {};
  for (const name of toolNames) {
    if (!readOnly.has(name)) approval[name] = 'user-approval';
  }
  return approval;
}
