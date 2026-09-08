const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const required = [
  'package.json', 'package-lock.json', 'README.md', 'START-HERE.md', 'DEPLOYMENT.md', 'V1.8_CHANGES.md', 'V1.9_CHANGES.md', 'V2.0_CHANGES.md', '.env.example',
  'client/package.json', 'client/src/App.tsx', 'client/src/components/pages/UniversePage.tsx',
  'server/package.json', 'server/src/app.ts', 'server/src/index.ts', 'server/src/controllers/universe.controller.ts', 'server/src/routes/universe.routes.ts',
  'server/src/models/auth-session.model.ts', 'server/src/models/chat-presence.model.ts',
  'start-local.cmd', 'verify-release.cmd', 'render.yaml', 'Dockerfile',
];

const forbiddenDirNames = new Set(['node_modules', 'dist', '.vite', 'coverage', 'uploads']);
const forbiddenFileNames = new Set(['.env', '.env.local', '.env.production', '.env.development']);
const forbiddenSuffixes = ['.tsbuildinfo', '.log'];
let failed = false;

for (const rel of required) {
  if (!fs.existsSync(path.join(root, rel))) {
    console.error(`[MISSING] ${rel}`);
    failed = true;
  }
}

function walk(directory, relative = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const rel = path.join(relative, entry.name);
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (forbiddenDirNames.has(entry.name)) {
        console.error(`[PRIVATE/BUILD ARTIFACT PRESENT] ${rel}`);
        failed = true;
        continue;
      }
      walk(full, rel);
      continue;
    }
    if (forbiddenFileNames.has(entry.name) || forbiddenSuffixes.some((suffix) => entry.name.endsWith(suffix))) {
      console.error(`[PRIVATE/BUILD ARTIFACT PRESENT] ${rel}`);
      failed = true;
    }
  }
}

walk(root);
if (failed) process.exit(1);
console.log('Release structure check passed: required source files exist and private/build artifacts are absent.');
