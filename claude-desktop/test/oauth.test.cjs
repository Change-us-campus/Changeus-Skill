const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm, stat } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { DesktopSession, RESOURCE, ISSUER, CALLBACK, CLIENT, SCOPE } = require('../oauth.cjs');

test('browser PKCE, callback state, persisted refresh and reauthorization', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'changeus-oauth-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const cache = join(directory, 'tokens.json');
  let launched, grants = [], refreshValid = true;
  const json = (data, status = 200) => Response.json(data, { status });
  const fetchFn = async (input, init = {}) => {
    const url = String(input);
    if (url.includes('/.well-known/oauth-protected-resource')) return json({
      resource: RESOURCE, authorization_servers: [ISSUER], scopes_supported: [SCOPE],
    });
    if (url.includes('/.well-known/oauth-authorization-server')) return json({
      issuer: ISSUER, authorization_endpoint: ISSUER + '/oauth/authorize',
      token_endpoint: ISSUER + '/oauth/token', response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],token_endpoint_auth_methods_supported: ['none'],
    });
    if (url !== ISSUER + '/oauth/token') return json({}, 404);
    const p = new URLSearchParams(init.body);
    const grant = p.get('grant_type');
    grants.push(grant);
    assert.equal(p.get('client_id'), CLIENT);
    assert.equal(p.get('resource'), RESOURCE);
    if (grant === 'authorization_code') {
      assert.equal(p.get('redirect_uri'), CALLBACK.href);
      assert.equal(createHash('sha256').update(p.get('code_verifier')).digest('base64url'), launched.searchParams.get('code_challenge'));
    } else if (!refreshValid) return json({ error: 'invalid_grant' }, 400);
    return json({ token_type: 'Bearer', access_token: 'access-' + grants.length,
      refresh_token: 'refresh-' + grants.length, expires_in: 300 });
  };
  const options = { cache, fetchFn, openBrowser: async url => { launched = new URL(url); } };
  const session = new DesktopSession(options);
  t.after(() => session.close());
  assert.equal(await session.waitForLogin(), 'NOT_STARTED');
  assert.equal(await session.accessToken(), undefined);
  const firstConsent = session.waitForLogin();
  assert.equal(launched.searchParams.get('scope'), SCOPE);
  assert.equal(launched.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(launched.searchParams.get('client_id'), CLIENT);
  const reply = new URL(CALLBACK);
  reply.searchParams.set('code', 'opaque-test-code');
  reply.searchParams.set('state', 'incorrect');
  assert.equal((await fetch(reply)).status, 400);
  assert.deepEqual(grants, []);
  reply.searchParams.set('state', launched.searchParams.get('state'));
  assert.equal((await fetch(reply)).status, 200);
  assert.equal(await firstConsent, 'AUTHORIZED');
  assert.equal(await session.waitForLogin(), 'AUTHORIZED');
  assert.equal(await session.accessToken(), 'access-1');
  assert.equal((await stat(cache)).mode & 0o777, 0o600);
  const restarted = new DesktopSession(options);
  t.after(() => restarted.close());
  assert.equal(await restarted.accessToken(), 'access-1');
  assert.equal(await restarted.accessToken('access-1'), 'access-2');
  refreshValid = false;
  assert.equal(await restarted.accessToken('access-2'), undefined);
  const cancelled = restarted.waitForLogin();
  const denial = new URL(CALLBACK);
  denial.searchParams.set('state', launched.searchParams.get('state'));
  denial.searchParams.set('error', 'access_denied');
  assert.equal((await fetch(denial)).status, 400);
  assert.equal(await cancelled, 'CANCELLED');
  assert.equal(await restarted.waitForLogin(), 'CANCELLED');
  assert.deepEqual(grants, ['authorization_code','refresh_token','refresh_token']);
});
