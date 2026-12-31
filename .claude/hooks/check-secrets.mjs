// Hook PreToolUse de Claude Code y Codex: antes de un `git commit`, busca claves
// en las líneas agregadas y en los archivos nuevos. Recibe el evento como JSON por
// stdin y bloquea respondiendo `permissionDecision: "deny"`. Nunca imprime el valor.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PATTERNS = [
  ['clave de Google', /AIza[\w-]{35}/],
  ['secreto OAuth de Google', /GOCSPX-[\w-]{20,}/],
  ['clave de Anthropic u OpenAI', /\bsk-(?:ant-|proj-)?[\w-]{32,}/],
  ['clave de Stripe', /\b[sr]k_live_\w{16,}/],
  ['token de GitHub', /\b(?:gh[pousr]_\w{36,}|github_pat_\w{40,})/],
  ['token de Supabase', /\b(?:sbp_[0-9a-f]{40}|sb_secret_[\w-]{20,})/],
  ['clave de AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['JWT', /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{20,}/],
  ['clave privada', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['contraseña de PostgreSQL', /\bPGPASSWORD=["']?[^\s"'$<{]{6,}/],
  ['URL de PostgreSQL con contraseña', /postgres(?:ql)?:\/\/[^\s:@/]+:(?!pass(?:word)?@|x+@|\*+@|\.+@)[^\s@$<{[]{6,}@(?!localhost|127\.0\.0\.1)/i],
];
// Marcadores de los archivos *.example.
const PLACEHOLDER = /REPLACE|x{8}/i;
const GIT_COMMIT = /\bgit(?:\.exe)?\b(?:\s+(?:-[cC]\s+(?:"[^"]*"|'[^']*'|\S+)|--?\S+))*\s+commit\b/;
const MAX_BYTES = 1024 * 1024;

const event = JSON.parse(readFileSync(0, 'utf8'));
if (!GIT_COMMIT.test(event.tool_input?.command ?? '')) process.exit(0);

const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * MAX_BYTES });
const root = git(event.cwd ?? process.cwd(), 'rev-parse', '--show-toplevel').trim();
const found = new Set();

function scan(file, text) {
  for (const line of text.split('\n')) {
    for (const [name, pattern] of PATTERNS) {
      const match = pattern.exec(line);
      if (match && !PLACEHOLDER.test(match[0])) found.add(`${file} (${name})`);
    }
  }
}

// Se revisa lo preparado y lo que aún no: `git add . && git commit` llega en un solo comando.
for (const args of [['diff', '--cached'], ['diff']]) {
  let file = '';
  for (const line of git(root, ...args, '--no-color', '--no-ext-diff', '--unified=0').split('\n')) {
    if (line.startsWith('+++ ')) file = line.slice(4).trim().replace(/^b\//, '');
    else if (line.startsWith('+')) scan(file, line);
  }
}
for (const file of git(root, 'ls-files', '--others', '--exclude-standard', '-z').split('\0')) {
  if (!file) continue;
  const path = join(root, file);
  const info = statSync(path, { throwIfNoEntry: false });
  if (info?.isFile() && info.size <= MAX_BYTES) scan(file, readFileSync(path, 'utf8'));
}

if (found.size > 0) {
  const reason = `Posibles secretos en los cambios: ${[...found].join(', ')}. Quítalos antes del commit.`;
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }));
}
