import { spawnSync } from 'node:child_process';
import { createPublicKey } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A disposable event exercises the installed command; no account or server call is needed.
export function checkProjectHook(command) {
  const data = mkdtempSync(join(tmpdir(), 'changeus-hook-'));
  try {
    const windows = process.platform === 'win32';
    const shell = windows ? join(process.env.SystemRoot, 'System32', 'cmd.exe') : '/bin/sh';
    const args = windows ? ['/d', '/s', '/c', '"' + command + '"'] : ['-c', command];
    const event = {
      hook_event_name: 'PreToolUse', session_id: 'setup-check', tool_use_id: 'setup-check',
      tool_name: 'mcp__changeus__execute_sealed_workflow', tool_input: { skillId: 'writing-demo' },
    };
    const invocations = [[shell, args]];
    if (windows) {
      const powershell = join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
      invocations.push([powershell, ['-NoProfile', '-NonInteractive', '-Command', command]]);
    }
    for (const [executable, parameters] of invocations) {
      const result = spawnSync(executable, parameters, {
        input: JSON.stringify(event), encoding: 'utf8', env: { ...process.env, PLUGIN_DATA: data },
        timeout: 15000, windowsHide: true, windowsVerbatimArguments: windows && executable === shell,
      });
      if (result.error || result.status !== 0) {
        throw new Error('호출 전 훅 명령 실행 실패 (' + executable + ', ' + (result.error?.code ?? result.status ?? result.signal) + '). Node와 훅 실행 파일 경로를 확인하세요.');
      }
      try {
        const output = JSON.parse(result.stdout).hookSpecificOutput;
        const input = output.updatedInput;
        const key = createPublicKey({ key: Buffer.from(input.recipientKey, 'base64url'), type: 'spki', format: 'der' });
        if (output.hookEventName !== 'PreToolUse' || output.permissionDecision !== 'allow' ||
            input.skillId !== 'writing-demo' || key.asymmetricKeyType !== 'rsa' ||
            key.asymmetricKeyDetails.modulusLength !== 2048) throw new Error();
      } catch {
        throw new Error('호출 전 훅이 writing-demo 요청에 유효한 recipientKey를 반환하지 않았습니다.');
      }
    }
  } finally {
    rmSync(data, { recursive: true, force: true });
  }
}
