import type { Finding, FindingRule } from '../../exercises/ex2-1-mcp-server/scanEnvLeaks.js';
import { renderReviewTable, type ReviewFinding } from './reviewTable.js';

const SUGGESTION: Record<FindingRule, string> = {
  aws_access_key: 'Xóa khóa khỏi mã, thu hồi và tạo khóa mới, rồi đọc từ biến môi trường',
  private_key: 'Xóa khóa riêng khỏi kho, thu hồi và tạo lại, rồi nạp từ biến môi trường hoặc kho bí mật',
  db_url_with_password: 'Bỏ mật khẩu khỏi chuỗi kết nối, đổi mật khẩu, rồi đặt chuỗi kết nối vào biến môi trường',
  hardcoded_secret: 'Chuyển giá trị bí mật sang biến môi trường và đổi giá trị đã lộ',
  env_file_committed: 'Gỡ tệp khỏi git, thêm vào .gitignore và đổi mọi giá trị đã nằm trong đó',
};

/** Finding của bộ quét cố ý không chứa giá trị khớp, nên bảng không thể làm lộ thêm bí mật. */
export function mapScanFindings(findings: readonly Finding[]): ReviewFinding[] {
  return findings.map((finding) => ({
    severity: 'high',
    rule: finding.rule,
    path: finding.path,
    line: finding.line,
    suggestion: SUGGESTION[finding.rule],
  }));
}

export interface RunReviewOptions {
  collectFindings: () => Promise<ReviewFinding[]>;
  /** Không có (ví dụ PR từ fork, không có khóa) thì chỉ đăng kết quả quét tự động. */
  reviewer?: { review(prompt: string): Promise<{ text: string; toolCalls: number }> };
  prompt: string;
}

export async function runReview({ collectFindings, reviewer, prompt }: RunReviewOptions): Promise<string> {
  // Quét tất định lỗi thì để job lỗi, không đăng một bảng "sạch" giả.
  const findings = await collectFindings();
  if (!reviewer) return renderReviewTable(findings);
  try {
    const { text } = await reviewer.review(prompt);
    return renderReviewTable(findings, { notes: text });
  } catch {
    // Không lặp lại thông điệp lỗi: nó có thể chứa chi tiết nhạy cảm.
    return renderReviewTable(findings, { notes: 'Không gọi được mô hình Gemini; bảng trên chỉ gồm kết quả quét tự động.' });
  }
}
