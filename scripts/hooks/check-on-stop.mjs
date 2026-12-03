// Claude Code Stop hook: runs `npm run check:quick` when the agent finishes a turn. If a check fails, it stops the
// agent from finishing and sends it the failing output to fix. It does this once: when the agent finishes again
// after being sent back (stop_hook_active), it is let go, so a check it can't fix never loops.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
// Keeps the message to the agent readable; the end of a section is where the errors are.
const MAX_SECTION_CHARS = 6000;

/** The output of each failed check, found by the `=== Name: command` headers and the summary scripts/check.mjs prints. */
function failedSections(output) {
  const sections = output.split(/^=== /m);
  const summary = sections.find((section) => section.startsWith('Summary')) ?? '';
  const failed = [...summary.matchAll(/^FAIL {2}(.+)$/gm)].map((match) => match[1]);
  return sections
    .filter((section) => failed.some((name) => section.startsWith(`${name}: `)))
    .map((section) => `=== ${section.length > MAX_SECTION_CHARS ? '...' + section.slice(-MAX_SECTION_CHARS) : section}`)
    .concat(`=== ${summary}`);
}

const input = JSON.parse(readFileSync(0, 'utf8'));
if (input.stop_hook_active) process.exit(0);

const { status, stdout } = spawnSync('npm run check:quick 2>&1', {
  cwd: ROOT,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
});
if (status === 0) process.exit(0);

const output = stdout ?? '';
const sections = failedSections(output);
const details = sections.length > 1 ? sections.join('\n') : output.slice(-MAX_SECTION_CHARS);
const reason = `npm run check:quick failed. Fix what it found before finishing:\n\n${details}`;
console.log(JSON.stringify({ decision: 'block', reason }));
