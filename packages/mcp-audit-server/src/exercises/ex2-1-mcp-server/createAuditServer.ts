import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { auditWcagButtons } from './auditWcagButtons.js';
import { collectFiles } from './collectFiles.js';
import { isEnvFile, scanEnvLeaks } from './scanEnvLeaks.js';

const findingSchema = z.object({
  rule: z.enum(['aws_access_key', 'private_key', 'db_url_with_password', 'hardcoded_secret', 'env_file_committed']),
  path: z.string(),
  line: z.number().int(),
});

const issueSchema = z.object({
  line: z.number().int(),
  snippet: z.string(),
  reason: z.enum(['missing_accessible_name', 'missing_type']),
});

export function failure(message: string) {
  return { isError: true as const, content: [{ type: 'text' as const, text: message }] };
}

/** Trả về đường dẫn tuyệt đối nếu `path` nằm trong `root`, ngược lại trả null. */
export function resolveInside(root: string, path: string): string | null {
  if (isAbsolute(path)) return null;
  const full = resolve(root, path);
  const rel = relative(root, full);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return null;
  return full;
}

export function createAuditServer({ root }: { root: string }): McpServer {
  const server = new McpServer({ name: 'lab6-audit', version: '0.1.0' });

  server.registerTool(
    'check_env_leaks',
    {
      title: 'Check environment secret leaks',
      description: 'Scan the repository for committed .env files and hard-coded secrets. Read only. Never returns secret values.',
      inputSchema: z.object({}),
      outputSchema: z.object({ scannedFiles: z.number().int(), findings: z.array(findingSchema) }),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const files = await collectFiles(root);
      const findings = scanEnvLeaks(files);
      return {
        content: [{ type: 'text', text: `Scanned ${files.length} files, found ${findings.length} possible leaks.` }],
        structuredContent: { scannedFiles: files.length, findings },
      };
    },
  );

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Audit buttons for accessible names',
      description: 'Check <button> elements in one file for an accessible name and an explicit type. Read only.',
      inputSchema: z.object({ path: z.string().min(1).describe('File path relative to the repository root') }),
      outputSchema: z.object({ path: z.string(), issues: z.array(issueSchema) }),
      annotations: { readOnlyHint: true },
    },
    async ({ path }) => {
      const full = resolveInside(root, path);
      if (full === null) return failure('Path must be a file inside the repository root.');
      if (isEnvFile(path)) return failure('Environment files are never read.');
      let html: string;
      try {
        html = await readFile(full, 'utf8');
      } catch {
        return failure(`Cannot read file: ${path}`);
      }
      const issues = auditWcagButtons(html);
      return {
        content: [{ type: 'text', text: `${path}: ${issues.length} button issues.` }],
        structuredContent: { path, issues },
      };
    },
  );

  return server;
}
