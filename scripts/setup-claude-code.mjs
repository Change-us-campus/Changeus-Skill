// Install only the Changeus project skill, its two hooks and its project MCP bridge.
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
if (!process.argv[2]) throw new Error('Usage: node scripts/setup-claude-code.mjs <Claude Code project>');
const endpoint = process.argv[3] ? new URL(process.argv[3]) : undefined;
if (endpoint && (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash)) {
  throw new Error('Use the HTTPS MCP endpoint supplied by Changeus.');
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
const script = join(root, 'plugins/changeus-writing/hooks/workflow.cjs');
const command = quote(process.execPath) + ' ' + quote(script) + ' --claude-code';
for (const event of ['PreToolUse', 'PostToolUse']) {
  // Preserve unrelated handlers when replacing an earlier Changeus installation.
  const entries = settings.hooks[event] ?? [];
  settings.hooks[event] = entries.flatMap(entry => {
    if (entry.matcher !== matcher || !Array.isArray(entry.hooks)) return [entry];
    const hooks = entry.hooks.filter(h =>
      !h.command?.endsWith("/plugins/changeus-writing/hooks/workflow.cjs' --claude-code"));
    return hooks.length ? [{ ...entry, hooks }] : [];
  });
  settings.hooks[event].push({ matcher, hooks: [{ type: 'command', command, timeout: 15 }] });
}
mcp.mcpServers ??= {};
mcp.mcpServers.changeus = endpoint ? { type: 'http', url: endpoint.href } : { type: 'stdio', command: process.execPath,
  args: [join(root, 'claude-desktop/bridge.cjs'), '--sealed'] };
await mkdir(dirname(skill), { recursive: true });
await copyFile(join(root, 'claude-code/skills/writing-demo/SKILL.md'), skill);
await save(settingsPath, settings);
await save(mcpPath, mcp);
