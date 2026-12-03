// Claude Code PreToolUse hook: refuses any tool call that would change a .env file, which holds the real keys.
// File tools are checked by the path they write to. A shell command is refused if it names a .env file at all,
// since a command can change a file in too many ways to tell apart; .env.example and the like stay allowed.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const ENV_IN_COMMAND = /(^|[\s'"=/<>])\.env($|[\s'";|&)<>])/;

function touchesEnv({ tool_name: tool, tool_input: input = {} }) {
  if (tool === 'Bash') return ENV_IN_COMMAND.test(input.command ?? '');
  const path = input.file_path ?? input.notebook_path ?? '';
  return basename(path) === '.env';
}

function deny(reason) {
  const decision = { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason };
  console.log(JSON.stringify({ hookSpecificOutput: decision }));
}

try {
  if (touchesEnv(JSON.parse(readFileSync(0, 'utf8')))) {
    deny('.env holds the real keys and is off limits to the agent. Ask the user to change it themselves.');
  }
} catch (error) {
  // Refuse rather than let an edit through when the hook can't tell what the call does.
  deny(`The .env guard hook failed, so the call was refused: ${error.message}`);
}
