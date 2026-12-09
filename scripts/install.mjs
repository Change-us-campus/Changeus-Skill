// Invoke from the student's open project, using the path to this checkout.
import { spawnSync } from 'node:child_process';
import { accessSync, constants, cpSync, mkdirSync, readFileSync, writeFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWindowsCodex } from './windows-codex.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const endpoint = 'https://mcp.test.changeus.ai/mcp';
const nodeDir = dirname(process.execPath);
const env = { ...process.env, PATH: [nodeDir, process.env.PATH].join(delimiter) };

function run(command, args, capture = false) {
  const result = spawnSync(command, args, {
    env, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${args.join(' ')} 실행 실패 (${result.status ?? result.signal})`);
  return result.stdout;
}

function executable(paths) {
  return paths.find(path => {
    try { accessSync(path, constants.X_OK); return statSync(path).isFile(); }
    catch { return false; }
  });
}

function installCodex() {
  const windows = process.platform === 'win32';
  const cli = windows ? findWindowsCodex(env) : executable([
    ...env.PATH.split(delimiter).filter(Boolean).map(dir => join(dir, 'codex')),
    '/Applications/Codex.app/Contents/Resources/codex',
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
  ]);
  if (!cli) throw new Error('Codex CLI를 찾을 수 없습니다. Codex 앱 또는 CLI 설치 경로를 확인하세요.');
  const plugin = 'changeus-writing@changeus-local';
  let marketplace = realpathSync(root);
  if (windows) {
    marketplace = join(process.env.LOCALAPPDATA, 'Changeus', 'skills');
    if (resolve(root) !== marketplace) {
      mkdirSync(marketplace, { recursive: true });
      for (const folder of ['.agents', 'plugins']) {
        cpSync(join(root, folder), join(marketplace, folder), { recursive: true });
      }
    }
  }
  if (windows || (process.platform === 'darwin' && process.env.CHANGEUS_MANAGED_INSTALL === '1')) {
    // Configure the installed copy only. Desktop hooks can start with a different PATH.
    const file = join(marketplace, 'plugins/changeus-writing/hooks/hooks.json');
    const definition = JSON.parse(readFileSync(file, 'utf8'));
    const node = "'" + process.execPath.replaceAll("'", "'\\''") + "'";
    for (const event of ['PreToolUse', 'PostToolUse']) {
      for (const entry of definition.hooks[event]) {
        for (const hook of entry.hooks) {
          if (windows) {
            const script = join(marketplace, 'plugins/changeus-writing/hooks/workflow.cjs');
            hook.commandWindows = `"${process.execPath}" "${script}"`;
          } else hook.command = node + ' "${PLUGIN_ROOT}/hooks/workflow.cjs"';
        }
      }
    }
    writeFileSync(file, JSON.stringify(definition, null, 2) + '\n');
  }
  run(cli, ['plugin', 'marketplace', 'add', marketplace]);
  run(cli, ['plugin', 'add', plugin]);
  const plugins = JSON.parse(run(cli, ['plugin', 'list', '-m', 'changeus-local', '--json'], true));
  if (!plugins.installed.some(p => p.pluginId === plugin && p.enabled)) {
    throw new Error('Changeus 플러그인 활성화를 확인할 수 없습니다.');
  }
  const servers = JSON.parse(run(cli, ['mcp', 'list', '--json'], true));
  const current = servers.find(s => s.name === 'changeus');
  if (!current?.enabled || current.transport?.url !== endpoint || current.transport.bearer_token_env_var) {
    run(cli, ['mcp', 'add', 'changeus', '--url', endpoint]);
  }
  const server = JSON.parse(run(cli, ['mcp', 'get', 'changeus', '--json'], true));
  if (!server.enabled || server.transport?.url !== endpoint) throw new Error('Changeus MCP 등록을 확인할 수 없습니다.');
  console.log('Codex 설치 완료. Changeus 로그인과 훅 신뢰 승인을 마친 뒤 $writing-demo-hook을 사용하세요.');
}

function installClaude(project) {
  if (!statSync(project).isDirectory()) throw new Error('현재 Claude 프로젝트 폴더를 지정하세요.');
  if (process.platform === 'darwin') {
    // nvm and packaged Node distributions keep npm next to the selected Node.
    const npm = executable(env.PATH.split(delimiter).filter(Boolean).map(dir => join(dir, 'npm')));
    if (!npm) throw new Error('Node.js와 함께 제공되는 npm을 찾을 수 없습니다.');
    run(npm, ['ci', '--prefix', join(root, 'claude-desktop'), '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund']);
  }
  run(process.execPath, [join(root, 'scripts/setup-claude-code.mjs'), project]);
  console.log(`Claude Code 설치 완료: ${project}\n프로젝트 훅과 연결을 승인하고 /writing-demo를 실행해 Changeus에 로그인하세요.`);
}

try {
  const [app, folder, ...extra] = process.argv.slice(2);
  if (!['codex', 'claude-code'].includes(app) || extra.length || (app === 'codex' && folder)) {
    throw new Error('사용법: node scripts/install.mjs codex | claude-code [현재 프로젝트 경로]');
  }
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js 22 이상으로 설치 스크립트를 실행하세요.');
  if (app === 'codex') installCodex();
  else installClaude(resolve(folder ?? process.cwd()));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
