const { auth } = require('@modelcontextprotocol/sdk/client/auth.js');
const { createServer } = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { mkdir, readFile, writeFile, rename, rm } = require('node:fs/promises');
const { join, dirname } = require('node:path');
const { homedir } = require('node:os');

const RESOURCE = 'https://mcp.test.changeus.ai/mcp';
const ISSUER = 'https://api.test.changeus.ai';
const CALLBACK = new URL('http://127.0.0.1:17893/callback');
const SCOPE = 'workflow:execute';
const CLIENT = 'changeus-claude-desktop';
const exec = promisify(execFile);
const appData = process.platform === 'win32'
  ? process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local')
  : join(homedir(), 'Library', 'Application Support');
const defaultCache = join(appData, 'Changeus', 'claude-test', 'session.json');

async function launchBrowser(url) {
  if (process.platform !== 'win32') return exec('/usr/bin/open', [url]);
  const powershell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  // Keep the OAuth URL out of shell syntax, including its query parameters.
  await exec(powershell, ['-NoProfile', '-NonInteractive', '-Command',
    "$ErrorActionPreference='Stop'; Start-Process -FilePath $env:CHANGEUS_BROWSER_URL"], {
    windowsHide: true, env: { ...process.env, CHANGEUS_BROWSER_URL: url },
  });
}

function localFetch(input, init = {}) {
  const u = new URL(input instanceof Request ? input.url : input);
  if (![new URL(RESOURCE).origin, ISSUER].includes(u.origin) || u.username || u.password) {
    throw new Error('Unexpected OAuth endpoint');
  }
  if (init.method?.toUpperCase() === 'POST' && u.origin !== ISSUER) throw new Error('Unexpected token endpoint');
  return fetch(input, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) });
}

// This local bridge pins both the resource and the authorization server.
// The MCP SDK supplies discovery, PKCE S256, the grant exchange and refresh handling.
class DesktopSession {
  constructor({ cache = defaultCache, openBrowser = launchBrowser, fetchFn = localFetch } = {}) {
    this.cache = cache;
    this.openBrowser = openBrowser;
    this.options = { serverUrl: RESOURCE, scope: SCOPE, fetchFn };
    this.redirectUrl = CALLBACK.href;
    this.clientMetadata = {
      client_name: CLIENT, redirect_uris: [CALLBACK.href], scope: SCOPE,
      token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    };
  }

  clientInformation() { return { client_id: CLIENT, issuer: ISSUER }; }
  tokens() { return this.record?.tokens; }
  state() { return (this.expectedState = randomBytes(32).toString('base64url')); }
  saveCodeVerifier(value) { this.verifier = value; }
  codeVerifier() { return this.verifier; }

  validateResourceURL(_, advertised) {
    if (advertised !== RESOURCE) throw new Error('Unexpected OAuth resource');
    return new URL(RESOURCE);
  }

  async saveTokens(tokens) {
    if (new URL(tokens.issuer).href !== new URL(ISSUER).href) throw new Error('Unexpected token issuer');
    const record = { tokens, expiresAt: Date.now() + (tokens.expires_in ?? 300) * 1000 };
    await mkdir(dirname(this.cache), { recursive: true, mode: 0o700 });
    const temp = this.cache + '.' + randomUUID();
    try {
      await writeFile(temp, JSON.stringify(record), { mode: 0o600, flag: 'wx' });
      await rename(temp, this.cache);
    } finally {
      await rm(temp, { force: true });
    }
    this.record = record;
  }

  async invalidateCredentials(scope) {
    if (scope === 'tokens' || scope === 'all') {
      this.record = undefined;
      await rm(this.cache, { force: true });
    }
  }

  async loadOnce() {
    if (this.loaded) return;
    try {
      const saved = JSON.parse(await readFile(this.cache, 'utf8'));
      if (saved.tokens?.issuer && new URL(saved.tokens.issuer).href === new URL(ISSUER).href &&
          typeof saved.tokens.access_token === 'string') this.record = saved;
    } catch (e) {
      if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e;
    }
    this.loaded = true;
  }

  async waitForLogin() {
    if (!this.finishLogin) return this.loginStatus ?? 'NOT_STARTED';
    // Bound each MCP call while allowing the browser session to outlive it.
    let timer;
    try {
      return await Promise.race([this.loginFinished, new Promise(resolve => {
        timer = setTimeout(() => resolve('PENDING'), 10000);
      })]);
    } finally {
      clearTimeout(timer);
    }
  }

  close(status = 'CANCELLED') {
    if (this.finishLogin) {
      this.loginStatus = status;
      this.finishLogin(status);
      this.finishLogin = undefined;
    }
    clearTimeout(this.timer);
    this.listener?.close();
    this.listener = undefined;
    this.expectedState = undefined;
    this.verifier = undefined;
  }

  async redirectToAuthorization(url) {
    if (url.origin !== ISSUER || url.username || url.password ||
        url.searchParams.get('code_challenge_method') !== 'S256' ||
        url.searchParams.get('state') !== this.expectedState) throw new Error('Invalid authorization URL');
    const server = createServer((req, res) => {
      void this.callback(req, res).catch(() => { res.writeHead(500).end('Connection failed.'); });
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(Number(CALLBACK.port), CALLBACK.hostname, resolve);
    });
    this.listener = server;
    this.loginFinished = new Promise(resolve => { this.finishLogin = resolve; });
    this.timer = setTimeout(() => this.close('TIMED_OUT'), 5 * 60 * 1000);
    try { await this.openBrowser(url.href); }
    catch (e) { this.close('FAILED'); throw e; }
  }

  async callback(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (req.method !== 'GET' || req.headers.host !== CALLBACK.host) return res.writeHead(400).end();
    const u = new URL(req.url, CALLBACK);
    if (u.origin !== CALLBACK.origin || u.pathname !== CALLBACK.pathname) return res.writeHead(404).end();
    const params = u.searchParams;
    if (!this.expectedState || params.getAll('state').length !== 1 || params.get('state') !== this.expectedState ||
        (params.has('iss') && params.get('iss') !== ISSUER)) return res.writeHead(400).end('Invalid callback.');
    this.expectedState = undefined;
    clearTimeout(this.timer);
    let status = 'FAILED';
    try {
      if (params.has('error') || params.getAll('code').length !== 1 || !params.get('code')) {
        status = params.get('error') === 'access_denied' ? 'CANCELLED' : 'FAILED';
        return res.writeHead(400).end('로그인이 완료되지 않았습니다. Claude에서 다시 시도하세요.');
      }
      await auth(this, { ...this.options, authorizationCode: params.get('code') });
      status = 'AUTHORIZED';
      res.writeHead(200).end('Changeus 연결이 완료되었습니다. Claude로 돌아가세요.');
    } finally {
      this.close(status);
    }
  }

  async accessToken(rejectedToken) {
    // Overlapping calls must share one login or refresh (refresh tokens can rotate).
    if (!this.preparing) this.preparing = this.prepare(rejectedToken).finally(() => { this.preparing = undefined; });
    return this.preparing;
  }

  async prepare(rejectedToken) {
    await this.loadOnce();
    if (this.listener) return undefined;
    if (this.record && this.record.tokens.access_token !== rejectedToken && this.record.expiresAt > Date.now() + 10000) {
      return this.record.tokens.access_token;
    }
    return await auth(this, this.options) === 'AUTHORIZED' ? this.record.tokens.access_token : undefined;
  }
}

module.exports = { RESOURCE, ISSUER, CALLBACK, CLIENT, SCOPE, DesktopSession };
