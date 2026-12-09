// Build an immutable local marketplace, then activate it in the trusted project.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { checkProjectHook } from './check-project-hook.mjs';

const begin = '# BEGIN Changeus project plugin';
const end = '# END Changeus project plugin';
const hash = data => createHash('sha256').update(data).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';

// A bare command name works in both cmd and PowerShell. Encode only the launcher
// so neither outer shell reparses user paths; the Node child inherits the hook pipes.
function windowsHookCommand(node, script) {
  const literal = value => "'" + value.replaceAll("'", "''") + "'";
  const launcher = [
    "$ErrorActionPreference = 'Stop'",
    '$info = New-Object System.Diagnostics.ProcessStartInfo',
    '$info.UseShellExecute = $false',
    '$info.FileName = ' + literal(node),
    '$info.Arguments = ' + literal('"' + script + '"'),
    '$child = [System.Diagnostics.Process]::Start($info)',
    '$child.WaitForExit()',
    'exit $child.ExitCode',
  ].join('\n');
  return 'powershell.exe -NoLogo -NoProfile -NonInteractive -EncodedCommand ' +
    Buffer.from(launcher, 'utf16le').toString('base64');
}

function projectConfig(original, block) {
  const lines = original.split(/\r?\n/);
  const starts = lines.filter(line => line === begin).length;
  const ends = lines.filter(line => line === end).length;
  if (!starts && !ends) return original + (original && !original.endsWith('\n') ? '\n' : '') + block;
  const first = lines.indexOf(begin), last = lines.indexOf(end);
  if (starts !== 1 || ends !== 1 || first >= last) throw new Error('프로젝트 설정의 Changeus 구역을 확인하세요.');
  return [...lines.slice(0, first), block.trimEnd(), ...lines.slice(last + 1)].join('\n');
}

export function setupCodexProject(root, directory) {
  const project = realpathSync(directory);
  if (project === realpathSync(homedir())) throw new Error('작업할 프로젝트 폴더를 열어 주세요.');
  const source = join(root, 'plugins/changeus-writing');
  const catalog = 'changeus-project-' + hash(project).slice(0, 12);
  const base = join(project, '.changeus', 'marketplaces');
  const hooks = JSON.parse(readFileSync(join(source, 'hooks/hooks.json'), 'utf8'));
  const script = 'hooks/workflow.cjs';
  const files = {
    [script]: readFileSync(join(source, script)),
    'skills/writing-demo-hook/SKILL.md': readFileSync(join(source, 'skills/writing-demo-hook/SKILL.md')),
    '.mcp.json': json({ mcpServers: { changeus: { url: 'https://mcp.test.changeus.ai/mcp' } } }),
  };
  // Include the runtime path and hook definition so cached plugins update on reinstall.
  const manifest = JSON.parse(readFileSync(join(source, 'plugin.json'), 'utf8'));
  const revision = hash(JSON.stringify([files, hooks, manifest, process.execPath, process.platform === 'win32' ? 3 : 2])).slice(0, 16);
  const marketplace = join(base, revision);
  const plugin = join(marketplace, 'plugins/changeus-writing');
  for (const event of ['PreToolUse', 'PostToolUse']) {
    for (const entry of hooks.hooks[event]) {
      for (const hook of entry.hooks) {
        const entrypoint = join(plugin, script);
        hook.command = hook.commandWindows = process.platform === 'win32'
          ? windowsHookCommand(process.execPath, entrypoint)
          : `"${process.execPath}" "${entrypoint}"`;
      }
    }
  }
  files['hooks/hooks.json'] = json(hooks);
  files['.codex-plugin/plugin.json'] = json({
    ...manifest, version: manifest.version + '-project.r' + revision,
    skills: './skills/', mcpServers: './.mcp.json',
  });
  const market = JSON.parse(readFileSync(join(root, '.agents/plugins/marketplace.json'), 'utf8'));
  market.name = catalog;
  const section = [begin, `[marketplaces."${catalog}"]`, 'source_type = "local"',
    'source = ' + JSON.stringify(marketplace), `[plugins."changeus-writing@${catalog}"]`, 'enabled = true', end, ''].join('\n');
  const config = join(project, '.codex/config.toml');
  const before = existsSync(config) ? readFileSync(config, 'utf8') : '';
  const after = projectConfig(before, section);
  const packageFiles = Object.entries(files).map(([name, value]) => [join('plugins/changeus-writing', name), value]);
  packageFiles.push(['.agents/plugins/marketplace.json', json(market)]);
  if (!existsSync(marketplace)) {
    mkdirSync(base, { recursive: true });
    const stage = mkdtempSync(join(base, '.install-'));
    try {
      for (const [name, value] of packageFiles) {
        const target = join(stage, name);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, value);
      }
      try { renameSync(stage, marketplace); }
      catch (e) { if (!existsSync(marketplace)) throw e; }
    } finally { rmSync(stage, { recursive: true, force: true }); }
  }
  // A partial uninstall can leave the revision directory but remove individual files.
  for (const [name, value] of packageFiles) {
    const file = join(marketplace, name);
    if (!existsSync(file)) {
      mkdirSync(dirname(file), { recursive: true });
      const temp = file + '.' + randomUUID();
      try {
        writeFileSync(temp, value, { flag: 'wx' });
        try { linkSync(temp, file); }
        catch (e) { if (e.code !== 'EEXIST') throw e; }
      } finally { rmSync(temp, { force: true }); }
    }
    if (!readFileSync(file).equals(Buffer.from(value))) {
      throw new Error('프로젝트 패키지 파일이 배포본과 다릅니다. 변경 내용을 확인하세요: ' + file);
    }
  }
  checkProjectHook(hooks.hooks.PreToolUse[0].hooks[0].commandWindows);
  console.log('호출 전 훅 명령 자체 검사 통과 (Codex 채팅의 훅 실행 여부는 첫 호출에서 확인).');
  if (before !== after) {
    mkdirSync(dirname(config), { recursive: true });
    const temp = config + '.' + randomUUID();
    try {
      writeFileSync(temp, after, { flag: 'wx' });
      if ((existsSync(config) ? readFileSync(config, 'utf8') : '') !== before) throw new Error('프로젝트 설정이 변경되었습니다. 설치를 다시 실행하세요.');
      renameSync(temp, config);
    } finally { rmSync(temp, { force: true }); }
  }
  console.log('프로젝트 설정 파일 준비 완료: ' + project +
    '\n앱 로드 미확인. 에이전트는 위 프로젝트 범위에서 플러그인 설치·활성화, 스킬, 두 훅과 Changeus MCP를 확인하세요. 확인 후 README의 Codex용 설치 완료 안내를 채팅에 표시하세요.');
}
