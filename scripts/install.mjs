// Invoke from the student's open project, using the path to this checkout.
import { spawnSync } from 'node:child_process';
import { accessSync, constants, readFileSync, writeFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setupCodexProject } from './setup-codex-project.mjs';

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
  if (process.platform === 'win32') {
    setupCodexProject(root, process.cwd());
    return;
  }
  const cli = executable([
    ...env.PATH.split(delimiter).filter(Boolean).map(dir => join(dir, 'codex')),
    '/Applications/Codex.app/Contents/Resources/codex',
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
  ]);
  if (!cli) throw new Error('Codex CLI를 찾을 수 없습니다. Codex 앱 또는 CLI 설치 경로를 확인하세요.');
  const plugin = 'changeus-writing@changeus-local';
  const marketplace = realpathSync(root);
  if (process.platform === 'darwin' && process.env.CHANGEUS_MANAGED_INSTALL === '1') {
    // Configure the installed copy only. Desktop hooks can start with a different PATH.
    const file = join(marketplace, 'plugins/changeus-writing/hooks/hooks.json');
    const definition = JSON.parse(readFileSync(file, 'utf8'));
    const node = "'" + process.execPath.replaceAll("'", "'\\''") + "'";
    for (const event of ['PreToolUse', 'PostToolUse']) {
      for (const entry of definition.hooks[event]) {
        for (const hook of entry.hooks) {
          hook.command = node + ' "${PLUGIN_ROOT}/hooks/workflow.cjs"';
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
}

try {
  const [app, folder, ...extra] = process.argv.slice(2);
  if (!['codex', 'claude-code'].includes(app) || extra.length || (app === 'codex' && folder)) {
    throw new Error('사용법: node scripts/install.mjs codex | claude-code [현재 프로젝트 경로]');
  }
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js 22 이상으로 설치 스크립트를 실행하세요.');
  if (app === 'codex') installCodex();
  else installClaude(resolve(folder ?? process.cwd()));
  const codex = app === 'codex';
  const steps = [];
  if (codex) steps.push('Codex의 설정 → Hooks에서 changeus-writing의 두 훅(PreToolUse, PostToolUse)을 모두 신뢰로 설정해 주세요.');
  const skill = codex ? '$writing-demo-hook' : '/writing-demo';
  steps.push(
    '지금 설치한 프로젝트에서 새 채팅을 열고 아래 문장을 복사해 보내세요.\n\n' +
      skill + ' 핸드드립이 처음인 직장인을 위한 주말 커피 클래스 소개글을 써줘. 참가자가 직접 한 잔을 내려보는 수업이야.',
    '체인저스 로그인 창이 열리면 로그인한 뒤 앱 연결에 동의해 주세요.',
    '새 채팅으로 돌아와 완성된 소개글을 확인하세요.',
  );
  const heading = codex && process.platform === 'win32'
    ? '설정 파일을 준비했습니다. 새 채팅에서 스킬을 확인해 주세요.'
    : 'Changeus 글쓰기 스킬이 설치되었습니다.';
  console.log([heading, ...steps.map((step, index) => (index + 1) + '. ' + step)].join('\n\n'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
