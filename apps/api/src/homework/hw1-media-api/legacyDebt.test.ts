import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findLegacyDebt } from './legacyDebt.js';

const file = (path: string, text: string) => ({ path, text });

describe('findLegacyDebt (detector)', () => {
  it('finds a gridfs import and reports the line', () => {
    const hits = findLegacyDebt([file('apps/api/src/a.ts', "const x = 1;\nimport Grid from 'gridfs-stream';")]);
    expect(hits).toEqual([{ rule: 'gridfs', path: 'apps/api/src/a.ts', line: 2 }]);
  });

  it('finds multer-gridfs-storage in a package.json', () => {
    const hits = findLegacyDebt([file('apps/api/package.json', '{ "dependencies": { "multer-gridfs-storage": "^5" } }')]);
    expect(hits.map((hit) => hit.rule)).toEqual(['gridfs']);
  });

  it('finds heroku urls, ReactDOM.render and old mongoose flags', () => {
    const hits = findLegacyDebt([
      file('apps/web/src/a.ts', "fetch('https://demo-app.herokuapp.com/posts')"),
      file('apps/web/src/b.tsx', 'ReactDOM.render(<App />, root);'),
      file('apps/api/src/c.ts', 'mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });'),
    ]);
    expect(hits.map((hit) => hit.rule).sort()).toEqual(['heroku', 'legacy-mongoose-flags', 'legacy-mongoose-flags', 'reactdom-render']);
  });

  it('flags form-data in the web workspace but not in the api', () => {
    const web = findLegacyDebt([file('apps/web/src/a.ts', "import FormData from 'form-data';")]);
    const api = findLegacyDebt([file('apps/api/src/a.ts', "import FormData from 'form-data';")]);
    expect(web.map((hit) => hit.rule)).toEqual(['node-form-data-in-web']);
    expect(api).toEqual([]);
  });

  it('flags firebase v8 style imports but not the modular sdk', () => {
    const old = findLegacyDebt([file('apps/web/src/a.ts', "import firebase from 'firebase';")]);
    const modern = findLegacyDebt([file('apps/web/src/a.ts', "import { getAuth } from 'firebase/auth';")]);
    expect(old.map((hit) => hit.rule)).toEqual(['firebase-v8']);
    expect(modern).toEqual([]);
  });

  it('is quiet on clean code', () => {
    expect(findLegacyDebt([file('apps/web/src/a.ts', "createRoot(container).render(<App />);")])).toEqual([]);
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'coverage' || name === '.git') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

describe('the real repository', () => {
  it('has no legacy debt in source code or package.json files', () => {
    const root = fileURLToPath(new URL('../../../../../', import.meta.url));
    const candidates = [...walk(join(root, 'apps')), ...walk(join(root, 'packages'))]
      .map((full) => ({ full, rel: relative(root, full).split(sep).join('/') }))
      .filter(({ rel }) => /(^|\/)package\.json$/.test(rel) || (/\/src\//.test(rel) && /\.(ts|tsx|js|jsx)$/.test(rel)))
      .filter(({ rel }) => !/\.test\.(ts|tsx)$/.test(rel));
    expect(candidates.length).toBeGreaterThan(20);
    const hits = findLegacyDebt(candidates.map(({ full, rel }) => ({ path: rel, text: readFileSync(full, 'utf8') })));
    expect(hits).toEqual([]);
  });
});
