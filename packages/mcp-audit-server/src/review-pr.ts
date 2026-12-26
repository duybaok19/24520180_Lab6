import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectFiles } from './exercises/ex2-1-mcp-server/collectFiles.js';
import { scanEnvLeaks } from './exercises/ex2-1-mcp-server/scanEnvLeaks.js';
import { createGeminiReviewer } from './bonus/bonus3-mcp-http/geminiAgent.js';
import { createGeminiClientFromEnv } from './bonus/bonus3-mcp-http/geminiClient.js';
import { toGeminiTools } from './bonus/bonus3-mcp-http/geminiTools.js';
import { mapScanFindings, runReview } from './bonus/bonus3-mcp-http/reviewRun.js';

// Chạy trong CI: quét bí mật (tất định), tùy chọn nhờ Gemini tóm tắt (chỉ khi có GEMINI_API_KEY), ghi bảng Markdown ra tệp.
// Tệp này không đăng gì lên GitHub; bước đăng bình luận nằm ở workflow và không có quyền merge hay approve.
const root = resolve(process.argv[2] ?? process.cwd());
const outFile = process.argv[3] ?? 'review.md';
const model = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';

const scan = async () => scanEnvLeaks(await collectFiles(root));

const { declarations } = toGeminiTools([
  {
    name: 'scan_env_secrets',
    description: 'Scan the repository for committed .env files and hard-coded secrets. Read only. Never returns secret values.',
    inputSchema: { type: 'object' },
    annotations: { readOnlyHint: true },
  },
]);

async function main(): Promise<void> {
  const reviewer = process.env.GEMINI_API_KEY
    ? createGeminiReviewer({
        client: createGeminiClientFromEnv(),
        model,
        tools: declarations,
        callTool: async (name) => {
          if (name !== 'scan_env_secrets') throw new Error('unknown tool');
          const findings = await scan();
          return JSON.stringify({ findingCount: findings.length, findings });
        },
      })
    : undefined;

  const markdown = await runReview({
    collectFindings: async () => mapScanFindings(await scan()),
    ...(reviewer ? { reviewer } : {}),
    prompt:
      'Review the checked-out pull request. Call scan_env_secrets, then summarise the result in Vietnamese in at most five sentences. Do not reveal secret values.',
  });
  writeFileSync(outFile, markdown, 'utf8');
  console.error(`Review written to ${outFile} (${reviewer ? 'with' : 'without'} Gemini notes)`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.name : 'Review failed');
  process.exit(1);
});
