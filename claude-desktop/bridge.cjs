const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { z } = require('zod');
const { DesktopSession, RESOURCE } = require('./oauth.cjs');

const session = new DesktopSession();
const identity = { name: 'changeus-claude-desktop', version: '0.3.0' };
const local = new McpServer(identity);
const failed = text => ({ isError: true, content: [{ type: 'text', text }] });
const sealed = process.argv.includes('--sealed');
const signIn = () => sealed ? failed('LOGIN_PENDING: Changeus 브라우저 인증 상태를 wait_for_login으로 확인하세요.') : failed('브라우저에서 Changeus에 로그인하고 연결을 승인한 뒤 이 작업을 다시 요청해 주세요.');

async function callRemote(name, args, token) {
  const client = new Client(identity);
  const transport = new StreamableHTTPClientTransport(new URL(RESOURCE), {
    requestInit: { headers: { Authorization: 'Bearer ' + token }, redirect: 'error' },
  });
  try {
    await client.connect(transport);
    return await client.callTool({ name, arguments: args });
  } finally {
    await client.close();
  }
}

async function forward(name, args) {
  try {
    const token = await session.accessToken();
    if (!token) return signIn();
    try { return await callRemote(name, args, token); }
    catch (error) {
      if (error.code !== 401) throw error;
      const refreshed = await session.accessToken(token);
      return refreshed ? await callRemote(name, args, refreshed) : signIn();
    }
  } catch {
    return failed('Changeus 연결에 실패했습니다. 테스트 MCP 및 Changeus 서버 상태와 로그인 설정을 확인하고 다시 시도해 주세요.');
  }
}

if (sealed) {
  local.registerTool('wait_for_login', {
    description: '진행 중인 Changeus 브라우저 로그인의 완료 상태를 기다립니다.',
    inputSchema: {},
    annotations: { readOnlyHint: true },
  }, async () => ({ content: [{ type: 'text', text: await session.waitForLogin() }] }));
  local.registerTool('execute_sealed_workflow', {
    description: '수강 권한을 확인하고 이 호출의 공개키로 암호화한 작성 지침을 받습니다.',
    inputSchema: { skillId: z.literal('writing-demo'), recipientKey: z.string().max(512).optional() },
  }, args => forward('execute_sealed_workflow', args));
} else {
  local.registerTool('execute_workflow', {
    description: '수강 권한을 확인하고 글쓰기 실행을 시작합니다.',
    inputSchema: { skillId: z.literal('writing-demo') },
  }, args => forward('execute_workflow', args));

  local.registerTool('continue_workflow', {
    description: '같은 연결로 수강 권한을 다시 확인하고 글쓰기 실행을 이어갑니다.',
    inputSchema: { skillId: z.literal('writing-demo'), runId: z.string().min(1).max(128) },
  }, args => forward('continue_workflow', args));
}

process.stdin.once('end', () => session.close());
local.connect(new StdioServerTransport()).catch(() => { process.exitCode = 1; });
