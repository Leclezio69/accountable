// Runs every check in turn, even after one fails, so a single run shows everything to fix.
// `--quick` leaves out the end-to-end tests.
import { spawnSync } from 'node:child_process';

const quick = process.argv.includes('--quick');

const CHECKS = [
  ['Prettier', 'prettier --check .'],
  ['ESLint', 'eslint --max-warnings 0 .'],
  ['ruff format', 'uv run ruff format --check backend'],
  ['ruff check', 'uv run ruff check backend'],
  ['tsc', 'npm run typecheck --workspace frontend'],
  ['ty', 'uv run ty check backend'],
  ['gitleaks (history)', 'gitleaks git --config .gitleaks.toml --redact --no-banner'],
  ['gitleaks (working tree)', 'gitleaks dir --config .gitleaks.toml --redact --no-banner .'],
  ...(quick
    ? [
        ['Frontend tests', 'npm run test:frontend'],
        ['Backend tests', 'npm run test:backend'],
      ]
    : [['Tests', 'npm test']]),
];

function run([name, command]) {
  console.log(`\n=== ${name}: ${command}`);
  const { status } = spawnSync(command, { shell: true, stdio: 'inherit' });
  return { name, passed: status === 0 };
}

const results = CHECKS.map(run);
const failed = results.filter((result) => !result.passed);

console.log('\n=== Summary');
for (const { name, passed } of results) console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}`);
console.log(
  failed.length ? `\n${failed.length} of ${results.length} checks failed` : `\nAll ${results.length} checks passed`,
);
process.exit(failed.length ? 1 : 0);
