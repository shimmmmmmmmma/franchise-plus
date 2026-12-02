'use strict';

const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'out');
if (!fs.existsSync(out) || !fs.statSync(out).isDirectory()) {
  throw new Error('Expected Next static export directory `out/`; run `next build` first.');
}

// This script runs only after a production static build: do not publish the dev-only error demo.
for (const demoPath of [
  path.join(out, 'login', 'demo'),
  path.join(out, 'login', 'demo.html'),
  path.join(out, 'login', 'demo.txt'),
]) {
  fs.rmSync(demoPath, { recursive: true, force: true });
}

const forbiddenName = /(^|\/)(?:\.env(?:\..*)?|\.netrc|id_rsa|id_ed25519|credentials(?:\.json)?|[^/]+\.(?:pem|key|p12|pfx))$/i;
const forbiddenDemoCopy = [
  'پیش‌نمایش خطاهای ورود',
  'قفل‌شدن کد پس از تلاش‌های ناموفق',
  'درخواست بیش از حد در بازهٔ زمانی کوتاه',
];
const sensitiveKey = /(?:SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|CREDENTIAL|DATABASE_URL|ACCESS_KEY)/i;
const secretValues = new Set();

for (const [name, value] of Object.entries(process.env)) {
  if (sensitiveKey.test(name) && typeof value === 'string' && value.length >= 8) secretValues.add(value);
}
const envFiles = fs.readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /^\.env(?:\..*)?$/.test(entry.name))
  .map((entry) => entry.name);
for (const envName of envFiles) {
  const parsed = dotenv.parse(fs.readFileSync(path.join(root, envName)));
  for (const [name, value] of Object.entries(parsed)) {
    if (sensitiveKey.test(name) && value.length >= 8) secretValues.add(value);
  }
}

const textExtensions = new Set(['.html', '.js', '.mjs', '.json', '.css', '.txt', '.xml', '.svg', '.map', '.webmanifest']);
const violations = [];

function walk(directory, relative = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const relativePath = path.posix.join(relative, entry.name);
    const absolutePath = path.join(directory, entry.name);
    if (forbiddenName.test(relativePath)) violations.push(`sensitive filename: ${relativePath}`);
    if (entry.isDirectory()) {
      walk(absolutePath, relativePath);
      continue;
    }
    if (!entry.isFile() || !textExtensions.has(path.extname(entry.name).toLowerCase())) continue;
    const content = fs.readFileSync(absolutePath, 'utf8');
    if (forbiddenDemoCopy.some((text) => content.includes(text))) violations.push(`development demo copy: ${relativePath}`);
    for (const secret of secretValues) {
      if (content.includes(secret)) {
        violations.push(`configured secret value detected in export: ${relativePath}`);
        break;
      }
    }
  }
}

walk(out);
if (fs.existsSync(path.join(out, 'login', 'demo'))) violations.push('development demo path still exists in static export');
if (violations.length) {
  console.error('Static export safety check failed:');
  for (const violation of violations) console.error(`- ${violation}`);
  process.exitCode = 1;
} else {
  console.log('Static export safety check passed (dev demo and sensitive files/values are absent).');
}
