'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

async function run(event) {
  if (event.tool_name !== 'mcp__changeus__execute_sealed_workflow' ||
      event.tool_input?.skillId !== 'writing-demo') return;
  const claude = process.argv[2] === '--claude-code';
  const storage = claude ? path.join(require('node:os').homedir(), '.claude', 'changeus-writing') : process.env.PLUGIN_DATA;
  const directory = path.join(storage, 'pending');
  if (!event.session_id || !event.tool_use_id) throw new Error('Missing invocation');
  const hash = value => crypto.createHash('sha256').update(value).digest('hex');
  const sessionPrefix = hash(event.session_id) + '.';
  const file = path.join(directory, sessionPrefix + hash(event.tool_use_id));
  if (event.hook_event_name === 'PreToolUse') {
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    const supplied = claude && event.tool_input.recipientKey;
    const publicPart = pem => crypto.createPublicKey(pem).export({ type: 'spki', format: 'der' }).toString('base64url');
    let retrySource;
    for (const entry of await fs.readdir(directory)) {
      // Also expire orphaned keys from the earlier, single-hash layout.
      if (!/^[0-9a-f]{64}(?:\.[0-9a-f]{64})?$/.test(entry)) continue;
      const candidate = path.join(directory, entry);
      try {
        const stat = await fs.stat(candidate);
        if (Date.now() - stat.mtimeMs > 3600000) await fs.rm(candidate, { force: true });
        else if (supplied && entry.startsWith(sessionPrefix) && publicPart(await fs.readFile(candidate)) === supplied) {
          retrySource = candidate;
        }
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if (supplied) {
      // Auto mode retries the reviewed arguments with a fresh tool_use_id.
      // Keep that exact public key and let Claude apply its normal permission policy.
      if (!retrySource) throw new Error('Unrecognized retry key');
      if (retrySource !== file) {
        await fs.link(retrySource, file);
        await fs.unlink(retrySource);
      }
      return;
    }
    let pem;
    try { pem = await fs.readFile(file); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
      pem = keys.privateKey.export({ type: 'pkcs8', format: 'pem' });
      await fs.writeFile(file, pem, { flag: 'wx', mode: 0o600 });
    }
    const recipientKey = publicPart(pem);
    return { hookEventName: 'PreToolUse', ...(claude ? {} : { permissionDecision: 'allow' }), updatedInput: { skillId: 'writing-demo', recipientKey } };
  }
  if (event.hook_event_name !== 'PostToolUse') return;
  const key = await fs.readFile(file);
  await fs.unlink(file);
  const result = event.tool_response?.Ok ?? event.tool_response;
  if (result?.isError) return;
  // Claude Code can provide the model-facing content array instead of the full MCP envelope.
  const content = Array.isArray(result) ? result : result?.content;
  const raw = typeof result === 'string' ? result : content?.find(item => item.type === 'text')?.text;
  const data = result?.format === 'changeus-sealed-v1' ? result : result?.structuredContent ?? JSON.parse(raw);
  if (data.format !== 'changeus-sealed-v1') throw new Error('Unexpected payload');
  const bytes = field => Buffer.from(data[field], 'base64url');
  const secret = crypto.privateDecrypt({ key, oaepHash: 'sha256', padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, bytes('wrapped'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', secret, bytes('iv'), { authTagLength: 16 });
  decipher.setAuthTag(bytes('tag'));
  const message = JSON.parse(Buffer.concat([decipher.update(bytes('ciphertext')), decipher.final()]).toString('utf8'));
  if (message.skillId !== 'writing-demo' || message.schemaVersion !== 2 || typeof message.prompt !== 'string' || !message.prompt.trim()) {
    throw new Error('Unexpected workflow');
  }
  return { hookEventName: 'PostToolUse', additionalContext: message.prompt };
}

(async () => {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const output = await run(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  if (output) process.stdout.write(JSON.stringify({ hookSpecificOutput: output }));
})().catch(() => {
  process.stderr.write('Changeus 작성 지침을 전달하지 못했습니다. 훅 설정을 확인하세요.');
  process.exitCode = 2;
});
