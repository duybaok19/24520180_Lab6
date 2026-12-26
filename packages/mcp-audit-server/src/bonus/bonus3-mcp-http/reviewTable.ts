export type Severity = 'high' | 'medium' | 'low';

export interface ReviewFinding {
  severity: Severity;
  rule: string;
  path: string;
  line: number | null;
  suggestion: string;
}

export const SIGN_OFF_LINE =
  '**Cần người duyệt xác nhận:** đây là gợi ý tự động, tác tử không có quyền phê duyệt hay gộp mã; người duyệt phải đọc và quyết định.';

const MAX_ROWS = 50;
const MAX_CELL = 200;
const MAX_NOTES = 2000;
const LABEL: Record<Severity, string> = { high: 'Cao', medium: 'Trung bình', low: 'Thấp' };
const ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** Văn bản từ mô hình hoặc từ PR là dữ liệu không tin cậy: vô hiệu hóa nhắc tên, HTML, liên kết và ký tự phá bảng. */
function escapeInline(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|')
    .replace(/\[/g, '\\[')
    .replace(/]/g, '\\]')
    .replace(/@/g, '@\u200b');
}

function cell(text: string): string {
  const flat = text.replace(/\r?\n|\r/g, ' ').trim();
  return escapeInline(flat.length > MAX_CELL ? `${flat.slice(0, MAX_CELL - 1)}…` : flat);
}

/** Ghi chú của mô hình: mỗi dòng đều nằm trong khối trích dẫn nên không thể tự thành tiêu đề, đường kẻ hay khối mã. */
function notesBlock(notes: string): string[] {
  const trimmed = notes.trim();
  if (trimmed === '') return [];
  const cut = trimmed.length > MAX_NOTES ? `${trimmed.slice(0, MAX_NOTES - 1)}…` : trimmed;
  return ['### Nhận xét của mô hình (chưa có người kiểm chứng)', '', ...cut.split(/\r?\n|\r/).map((line) => `> ${escapeInline(line)}`), ''];
}

function pathCell(path: string): string {
  return `\`${path.replace(/[`\r\n|]/g, "'")}\``;
}

export function renderReviewTable(findings: readonly ReviewFinding[], options: { notes?: string } = {}): string {
  const lines = ['## Kết quả rà soát tự động', ''];
  if (findings.length === 0) {
    lines.push('Không có phát hiện nào.');
  } else {
    const sorted = [...findings].sort(
      (a, b) => ORDER[a.severity] - ORDER[b.severity] || a.path.localeCompare(b.path) || (a.line ?? 0) - (b.line ?? 0),
    );
    lines.push('| Mức | Quy tắc | Tệp | Dòng | Gợi ý |', '| --- | --- | --- | --- | --- |');
    for (const item of sorted.slice(0, MAX_ROWS)) {
      lines.push(`| ${LABEL[item.severity]} | ${cell(item.rule)} | ${pathCell(item.path)} | ${item.line ?? '-'} | ${cell(item.suggestion)} |`);
    }
    if (sorted.length > MAX_ROWS) lines.push('', `…và ${sorted.length - MAX_ROWS} phát hiện khác (xem nhật ký của job).`);
  }
  lines.push('', ...notesBlock(options.notes ?? ''), SIGN_OFF_LINE);
  return `${lines.join('\n')}\n`;
}
