# Changeus 수강생용 스킬

Node.js 22 이상과 구독 중인 앱을 준비한 뒤 이 저장소를 내려받으세요. 글은 사용자의 구독 모델이 작성하며 수강 권한은 매 호출마다 Changeus가 확인합니다. 설치한 뒤에도 체크아웃을 보관하세요.

## 한 번에 설치하기

GitHub 주소와 작성 요청을 받은 에이전트는 현재 프로젝트에 이 저장소를 `Changeus-Skill` 폴더로 내려받고, **대화가 열린 프로젝트 폴더에서** 현재 앱에 해당하는 명령 하나를 직접 실행하세요. 이미 받은 저장소가 있으면 그 스크립트 경로를 사용하세요. Node 22 이상이 nvm에 설치되어 있으면 해당 버전으로 실행하세요.

| 현재 앱 | 실행할 명령 | 설치 범위 |
| --- | --- | --- |
| Codex | `node ./Changeus-Skill/scripts/install.mjs codex` | 개인 마켓플레이스, 글쓰기 플러그인(스킬과 두 훅), Changeus MCP |
| Claude 앱의 Code 모드 | `node ./Changeus-Skill/scripts/install.mjs claude-code` | 현재 프로젝트의 스킬, 호출 전후 훅, Changeus MCP 및 macOS 로그인 브리지 의존성 |

Claude 프로젝트와 실행 폴더가 다르면 마지막 인자로 프로젝트 절대 경로를 지정하세요. macOS는 전용 브리지로 로그인하고 다른 OS에서는 Claude 기본 HTTP 연결을 사용하므로 서버가 해당 OAuth 콜백을 허용해야 합니다.

설치 후 원래 작성 요청을 이어가세요. 사용자에게 표시되는 Changeus 로그인과 연결·훅 신뢰 승인은 사용자가 직접 완료합니다. Codex는 `$writing-demo-hook`, Claude Code는 `/writing-demo`를 사용합니다. 현재 채팅에 새 도구가 표시되지 않으면 같은 프로젝트에서 새 채팅을 열고 원래 요청을 다시 보내세요.

테스트 서버는 `https://mcp.test.changeus.ai/mcp`, 학생 로그인 사이트는 `https://test.changeus.ai`입니다.

## 테스트

“핸드드립이 처음인 직장인을 위한 주말 커피 클래스 소개글을 작성해줘. 참가자가 직접 한 잔을 내려보는 수업이야.”라고 요청한 뒤 “조금 더 편안하게 바꿔줘”라고 보내세요. 두 요청에 각각 `execute_sealed_workflow`가 호출됩니다. 도구 기록에는 공개키와 암호문이 있고, 모델용 훅 컨텍스트 및 로컬 세션에는 원문이 포함될 수 있습니다.

이 저장소의 `skills/writing-demo`와 Claude 일반 채팅 확장은 이전 2단계 프로토콜용입니다. 테스트 서버의 기본 설정에서는 위 앱별 설치 방법을 사용하세요.
