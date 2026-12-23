import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

const secret = process.env.MONITOR_PASSWORD || '';
if (!secret) {
  console.log('MONITOR_PASSWORD is empty; nothing to redact.');
  process.exit(0);
}

const roots = ['test-results', 'playwright-report'].filter((dir) => existsSync(dir));
const textExt = new Set(['.md', '.json', '.txt', '.html', '.log', '.xml', '.trace', '.network']);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

function redactText(path) {
  const raw = readFileSync(path);
  const text = raw.toString('utf8');
  if (!text.includes(secret)) return false;
  writeFileSync(path, text.split(secret).join('[redacted]'));
  return true;
}

let redacted = 0;
for (const root of roots) {
  for (const path of walk(root)) {
    if (path.endsWith('.zip')) {
      const dir = mkdtempSync(join(tmpdir(), 'monitor-redact-'));
      try {
        execFileSync('unzip', ['-q', path, '-d', dir]);
        let changed = false;
        for (const inner of walk(dir)) {
          if (!textExt.has(extname(inner)) && !inner.endsWith('.trace')) continue;
          if (redactText(inner)) changed = true;
        }
        if (changed) {
          const zipAbs = resolve(path);
          const repacked = `${zipAbs}.redacted`;
          execFileSync('zip', ['-qr', repacked, '.'], { cwd: dir });
          rmSync(zipAbs);
          renameSync(repacked, zipAbs);
          redacted += 1;
          console.log(`redacted archive ${path}`);
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
      continue;
    }
    if (!textExt.has(extname(path))) continue;
    if (redactText(path)) {
      redacted += 1;
      console.log(`redacted ${path}`);
    }
  }
}
console.log(`redaction done (${redacted} file(s))`);
