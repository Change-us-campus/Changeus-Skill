// Resolve the CLI before changing the marketplace or MCP configuration.
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

function* candidates(env) {
  for (const entry of env.PATH.split(';')) {
    const dir = entry.replace(/^"|"$/g, '');
    if (isAbsolute(dir)) yield join(dir, 'codex.exe');
  }

  if (env.CODEX_CLI_PATH && isAbsolute(env.CODEX_CLI_PATH)) yield env.CODEX_CLI_PATH;
  if (env.SystemRoot) {
    const shell = join(env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
    const query = "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); " +
      "Get-AppxPackage -Name OpenAI.Codex | Select-Object -ExpandProperty InstallLocation";
    const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', query], {
      env, encoding: 'utf8', windowsHide: true, timeout: 10000,
    });
    if (result.status === 0) {
      for (const dir of result.stdout.trim().split(/\r?\n/)) {
        if (isAbsolute(dir)) yield join(dir, 'app/resources/codex.exe');
      }
    }
  }
  if (!env.LOCALAPPDATA) return;
  const bin = join(env.LOCALAPPDATA, 'OpenAI/Codex/bin');
  yield join(bin, 'codex.exe');
  yield join(env.LOCALAPPDATA, 'Programs/OpenAI/Codex/bin/codex.exe');
  // Some desktop releases stage the bundled CLI under a version-specific directory.
  let entries;
  try { entries = readdirSync(bin, { withFileTypes: true }); }
  catch { return; }
  for (const entry of entries) {
    if (entry.isDirectory()) yield join(bin, entry.name, 'codex.exe');
  }
}

export function findWindowsCodex(env) {
  const seen = new Set();
  const failures = [];
  const commands = ['plugin marketplace add', 'plugin add', 'plugin list', 'mcp add', 'mcp list', 'mcp get'];
  for (const file of candidates(env)) {
    const key = file.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    try { if (!statSync(file).isFile()) continue; }
    catch { continue; }
    let supported = true;
    for (const command of commands) {
      const result = spawnSync(file, [...command.split(' '), '--help'], {
        env, encoding: 'utf8', windowsHide: true, timeout: 5000,
      });
      const help = (result.stdout ?? '') + (result.stderr ?? '');
      if (result.status !== 0 || !help.includes('codex ' + command)) {
        failures.push(`${file} — ${command} (${result.error?.code ?? result.status ?? '실행 실패'})`);
        supported = false;
        break;
      }
    }
    if (supported) return file;
  }
  throw new Error('설치에 필요한 plugin 및 mcp 명령을 지원하는 Codex CLI를 찾지 못했습니다. ' +
    'Codex 앱 설치 및 업데이트 상태를 확인하세요.' +
    (failures.length ? '\n확인한 실행 파일:\n' + failures.join('\n') : ''));
}
