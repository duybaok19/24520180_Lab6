import { readFile, writeFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { collectFiles } from '../../exercises/ex2-1-mcp-server/collectFiles.js';
import { failure, resolveInside } from '../../exercises/ex2-1-mcp-server/createAuditServer.js';
import { isEnvFile, scanEnvLeaks } from '../../exercises/ex2-1-mcp-server/scanEnvLeaks.js';
import { auditAriaSnapshot } from './auditAriaSnapshot.js';
import { proposeA11yPatch } from './proposeA11yPatch.js';

export type GetAriaSnapshot = (url: string) => Promise<string>;

const findingSchema = z.object({
  rule: z.enum(['aws_access_key', 'private_key', 'db_url_with_password', 'hardcoded_secret', 'env_file_committed']),
  path: z.string(),
  line: z.number().int(),
});

const violationSchema = z.object({
  rule: z.enum([
    'unnamed_button',
    'unnamed_link',
    'unnamed_form_control',
    'unnamed_image',
    'missing_main',
    'missing_h1',
    'multiple_h1',
    'skipped_heading_level',
  ]),
  line: z.number().int(),
  role: z.string(),
  name: z.string().optional(),
});

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Chỉ cho phép http(s) tới máy cục bộ và không có user:pass, để tool không bị lợi dụng truy cập địa chỉ nội bộ khác (SSRF). */
function parseLocalUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!LOCAL_HOSTS.has(url.hostname)) return null;
  if (url.username !== '' || url.password !== '') return null;
  return url;
}

export function createDevAgentServer({ root, getAriaSnapshot }: { root: string; getAriaSnapshot: GetAriaSnapshot }): McpServer {
  const server = new McpServer({ name: 'lab6-dev-agent', version: '0.1.0' });

  server.registerTool(
    'scan_env_secrets',
    {
      title: 'Scan for exposed secrets',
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
    'audit_wcag_route',
    {
      title: 'Audit a running route for accessibility problems',
      description:
        'Open a page that is served from localhost, read its accessibility tree and list WCAG-style problems (unnamed controls, heading order, landmarks). Read only.',
      inputSchema: z.object({ url: z.string().min(1).describe('http(s) URL on localhost, 127.0.0.1 or [::1]') }),
      outputSchema: z.object({ url: z.string(), violationCount: z.number().int(), violations: z.array(violationSchema) }),
      annotations: { readOnlyHint: true },
    },
    async ({ url }) => {
      const parsed = parseLocalUrl(url);
      if (parsed === null) return failure('Only http(s) URLs on localhost, 127.0.0.1 or [::1] without credentials are allowed.');
      let snapshot: string;
      try {
        snapshot = await getAriaSnapshot(url);
      } catch {
        return failure('Could not read the page. Is the dev server running at that address?');
      }
      const violations = auditAriaSnapshot(snapshot);
      return {
        content: [{ type: 'text', text: `${url}: ${violations.length} accessibility problems.` }],
        structuredContent: { url, violationCount: violations.length, violations },
      };
    },
  );

  server.registerTool(
    'propose_a11y_patch',
    {
      title: 'Propose (and optionally apply) an accessibility patch',
      description:
        'Turn clickable <div onClick> elements in one .tsx/.jsx/.html file into <button type="button">. Returns a unified diff. Writes the file ONLY when apply is true. MUTATING: requires human approval.',
      inputSchema: z.object({
        path: z.string().min(1).describe('File path relative to the repository root'),
        apply: z.boolean().default(false).describe('Write the patch to disk. Default false (dry run).'),
      }),
      outputSchema: z.object({
        path: z.string(),
        applied: z.boolean(),
        changeCount: z.number().int(),
        diff: z.string(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    async ({ path, apply }) => {
      const full = resolveInside(root, path);
      if (full === null) return failure('Path must be a file inside the repository root.');
      if (isEnvFile(path)) return failure('Environment files are never read or changed.');
      if (!/\.(tsx|jsx|html)$/.test(path)) return failure('Only .tsx, .jsx and .html files can be patched.');
      let source: string;
      try {
        source = await readFile(full, 'utf8');
      } catch {
        return failure(`Cannot read file: ${path}`);
      }
      const proposal = proposeA11yPatch(path, source);
      const shouldWrite = apply && proposal.changes.length > 0;
      if (shouldWrite) await writeFile(full, proposal.patched);
      return {
        content: [
          {
            type: 'text',
            text: `${path}: ${proposal.changes.length} change(s), ${shouldWrite ? 'applied' : 'not applied'}.`,
          },
        ],
        structuredContent: { path, applied: shouldWrite, changeCount: proposal.changes.length, diff: proposal.diff },
      };
    },
  );

  return server;
}
