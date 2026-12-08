# Changeus 수강생용 스킬

Node.js 22 이상과 구독 중인 앱을 준비한 뒤 이 저장소를 내려받으세요. 글은 사용자의 구독 모델이 작성하며 수강 권한은 매 호출마다 Changeus가 확인합니다. 설치한 뒤에도 체크아웃을 보관하세요.

## Codex 앱

저장소 루트에서 다음을 실행합니다.

```sh
codex plugin marketplace add "$PWD"
codex plugin add changeus-writing@changeus-local
```

테스트 MCP 주소를 등록하세요. OAuth 발급자는 `https://api.test.changeus.ai`이고 학생 로그인 사이트는 `https://test.changeus.ai`입니다.

```sh
codex mcp add changeus --url https://mcp.test.changeus.ai/mcp
```

앱에서 Changeus OAuth 로그인을 완료하고 설정의 Hooks에서 Changeus 호출 전·후 훅을 신뢰합니다. 새 채팅에서 `$writing-demo-hook`을 선택하세요.

## Claude 앱의 Code 모드

저장소 루트에서 다음 명령으로 테스트 서버 연결과 훅을 설치하세요.

```sh
npm ci --prefix claude-desktop
node scripts/setup-claude-code.mjs "$HOME/Documents/Codex/changeus-claude-test"
```

기본 주소는 `https://mcp.test.changeus.ai/mcp`입니다. 다른 HTTPS MCP 주소를 지정할 때는 두 번째 인자로 전달합니다. macOS에서 기본 주소로 연결하면 Changeus 전용 브리지가 브라우저 로그인을 시작합니다. 다른 HTTPS 주소나 다른 OS에서는 Claude의 HTTP MCP 연결을 사용하므로 서버에서 해당 클라이언트의 OAuth 콜백을 허용해야 합니다.

```sh
node scripts/setup-claude-code.mjs "$HOME/Documents/Codex/changeus-claude-test" "$CHANGEUS_MCP_URL"
```

Claude 앱의 Code 모드에서 이 컴퓨터와 위 프로젝트 폴더를 선택하고 새 채팅을 엽니다. 오른쪽 커넥터에서 Changeus에 연결 요청이 있으면 검토하고 승인합니다. 프로젝트 훅도 검토한 뒤 `/writing-demo`를 선택하세요. Changeus 로그인 창이 열리면 승인한 다음 원래 요청을 다시 보냅니다.

## 테스트

“핸드드립이 처음인 직장인을 위한 주말 커피 클래스 소개글을 작성해줘. 참가자가 직접 한 잔을 내려보는 수업이야.”라고 요청한 뒤 “조금 더 편안하게 바꿔줘”라고 보내세요. 두 요청에 각각 `execute_sealed_workflow`가 호출됩니다. 도구 기록에는 공개키와 암호문이 있고, 모델용 훅 컨텍스트 및 로컬 세션에는 원문이 포함될 수 있습니다.

이 저장소의 `skills/writing-demo`와 Claude 일반 채팅 확장은 이전 2단계 프로토콜용입니다. 테스트 서버의 기본 설정에서는 위 앱별 설치 방법을 사용하세요.
