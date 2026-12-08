# macOS Claude Desktop 테스트 서버 확장

이 확장은 서버의 레거시 2단계 도구가 활성화된 경우에 사용합니다. 일반 Claude Desktop의 **설정 → 확장 → 고급 설정 → 확장 설치**에서 `changeus.mcpb`를 선택합니다. 이전 키 방식 확장이 설치되어 있으면 같은 이름의 기존 확장을 교체하고 새 대화를 엽니다.

1. 일반 채팅에서 Changeus 도구를 활성화하고 “Changeus 글쓰기 데모로 커피 클래스 소개문을 작성해줘”라고 요청합니다.
2. 첫 호출에서 브라우저가 열립니다. Changeus에 로그인하고 앱 연결을 승인합니다. 브라우저에서 완료 메시지를 본 뒤 Claude로 돌아와 요청을 다시 보냅니다.
3. 새 작성 및 수정 요청은 서버에서 현재 수강 권한을 확인합니다. 토큰이 만료되면 갱신하며, 갱신 권한이 만료되거나 폐기되면 다시 로그인합니다.

이 확장은 Node.js 22 이상을 사용합니다. 대상 MCP 주소는 `https://mcp.test.changeus.ai/mcp`, OAuth 발급자는 `https://api.test.changeus.ai`, 범위는 `workflow:execute`, 공개 클라이언트 ID는 `changeus-claude-desktop`입니다. Changeus에는 `http://127.0.0.1:17893/callback`을 정확히 등록합니다. 이 포트는 로그인할 때 잠시 사용하므로 동시에 하나의 앱에서 로그인합니다. 클라우드용 배포는 공개 HTTPS MCP 주소와 해당 앱의 기본 OAuth 연동을 사용합니다.

재시작 후 연결을 복구하기 위해 이 Mac의 `~/Library/Application Support/Changeus/claude-test/session.json`에 토큰을 소유자 전용 권한으로 저장합니다. 계정을 바꾸려면 Claude Desktop 및 이 테스트 연결을 사용 중인 Claude Code를 종료한 뒤 해당 파일만 삭제하고 다시 연결합니다. 서버에서 연결을 해제하는 절차도 있다면 함께 진행합니다.

## 패키지 재생성

`claude-desktop` 디렉터리에서 Node 22 이상으로 다음을 실행합니다. 빌드 시 zip 명령이 필요합니다.

```sh
npm ci
npm test
npm run build
```

`out/changeus.mcpb`에는 manifest, 실행 가능한 번들, 서드파티 라이선스가 들어 있습니다. 설치할 때 별도 npm 다운로드는 필요하지 않습니다. 테스트는 실제 계정 없이 로컬 콜백과 테스트용 인증 응답으로 로그인, state·PKCE, 갱신, 재로그인을 확인합니다.
