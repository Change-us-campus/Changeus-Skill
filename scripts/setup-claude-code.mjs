// Install only the Changeus project skill, its two hooks and its HTTPS MCP connection.
import { createRequire } from 'node:module';
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) throw new Error('Usage: node scripts/setup-claude-code.mjs <Claude Code project>');
const endpoint = new URL(process.argv[3] ?? 'https://mcp.test.changeus.ai/mcp');
if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
  throw new Error('Use the HTTPS MCP endpoint supplied by Changeus.');
}
let connection = { type: 'http', url: endpoint.href };
if (process.platform === 'darwin' && endpoint.href === 'https://mcp.test.changeus.ai/mcp') {
  const bridge = join(root, 'claude-desktop/bridge.cjs');
  try { createRequire(bridge).resolve('@modelcontextprotocol/sdk/client/auth.js'); }
  catch { throw new Error('저장소 루트에서 npm ci --prefix claude-desktop 을 실행한 다음 다시 설치하세요.'); }
  connection = { type: 'stdio', command: process.execPath, args: [bridge, '--sealed'] };
}
const project = resolve(process.argv[2]);
const skill = join(project, '.claude/skills/writing-demo/SKILL.md');
const settingsPath = join(project, '.claude/settings.json');
const mcpPath = join(project, '.mcp.json');
async function readConfig(file) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
}
async function save(file, value) {
  const temp = file + '.' + randomUUID();
  await writeFile(temp, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  await rename(temp, file);
}
const quote = text => "'" + text.replaceAll("'", "'\\''") + "'";
const settings = await readConfig(settingsPath);
const mcp = await readConfig(mcpPath);
settings.hooks ??= {};
const matcher = '^mcp__changeus__execute_sealed_workflow$';
const windows = process.platform === 'win32';
const source = join(root, 'plugins/changeus-writing/hooks/workflow.cjs');
const script = windows ? join(process.env.LOCALAPPDATA, 'Changeus/claude-code/hooks/workflow.cjs') : source;
if (windows) {
  await mkdir(dirname(script), { recursive: true });
  await copyFile(source, script);
}
const command = quote(process.execPath) + ' ' + quote(script) + ' --claude-code';
for (const event of ['PreToolUse', 'PostToolUse']) {
  // Preserve unrelated handlers when replacing an earlier Changeus installation.
  const entries = settings.hooks[event] ?? [];
  settings.hooks[event] = entries.flatMap(entry => {
    if (entry.matcher !== matcher || !Array.isArray(entry.hooks)) return [entry];
    const hooks = entry.hooks.filter(h => {
      if (h.args?.[0] === script && h.args?.[1] === '--claude-code') return false;
      return !h.command?.replaceAll('\\', '/').endsWith("/plugins/changeus-writing/hooks/workflow.cjs' --claude-code");
    });
    return hooks.length ? [{ ...entry, hooks }] : [];
  });
  const handler = windows
    ? { type: 'command', command: process.execPath, args: [script, '--claude-code'], timeout: 15 }
    : { type: 'command', command, timeout: 15 };
  settings.hooks[event].push({ matcher, hooks: [handler] });
}
mcp.mcpServers ??= {};
mcp.mcpServers.changeus = connection;
await mkdir(dirname(skill), { recursive: true });
await copyFile(join(root, 'claude-code/skills/writing-demo/SKILL.md'), skill);
await save(settingsPath, settings);
await save(mcpPath, mcp);
