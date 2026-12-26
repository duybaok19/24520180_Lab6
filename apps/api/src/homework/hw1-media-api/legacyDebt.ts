export interface SourceFile {
  path: string;
  text: string;
}

export interface DebtHit {
  rule: string;
  path: string;
  line: number;
}

interface Rule {
  name: string;
  pattern: RegExp;
  appliesTo?: RegExp;
}

// Mẫu được ghép từ các mảnh nhỏ để chính file này không chứa nguyên cụm từ cần cấm.
const RULES: Rule[] = [
  { name: 'grid-storage', pattern: new RegExp(['grid', 'fs'].join(''), 'i') },
  { name: 'heroku', pattern: new RegExp(['heroku', 'app\\.com'].join(''), 'i') },
  { name: 'reactdom-render', pattern: new RegExp(['ReactDOM', '\\.render\\s*\\('].join('')) },
  { name: 'legacy-mongoose-flags', pattern: new RegExp(['useNew', 'UrlParser|useUnified', 'Topology'].join('')) },
  {
    name: 'node-form-data-in-web',
    pattern: new RegExp(['[\'"]form', '-data[\'"]'].join('')),
    appliesTo: /^apps\/web\//,
  },
  { name: 'firebase-v8', pattern: new RegExp(['(?:from\\s+|require\\()[\'"]fire', 'base[\'"]'].join('')) },
];

export function findLegacyDebt(files: SourceFile[]): DebtHit[] {
  const hits: DebtHit[] = [];
  for (const file of files) {
    const lines = file.text.split(/\r?\n/);
    lines.forEach((text, index) => {
      for (const rule of RULES) {
        if (rule.appliesTo && !rule.appliesTo.test(file.path)) continue;
        if (rule.pattern.test(text)) hits.push({ rule: rule.name, path: file.path, line: index + 1 });
      }
    });
  }
  return hits;
}
