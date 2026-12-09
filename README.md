# Changeus 수강생용 스킬

구독 중인 앱을 준비한 뒤 이 저장소를 내려받으세요. 글은 사용자의 구독 모델이 작성하며 수강 권한은 매 호출마다 Changeus가 확인합니다.

## 에이전트 실행 순서

수강생이 저장소 주소와 작업을 함께 보내면 아래 순서로 진행하세요. 원래 작업 내용을 기억해 두고, 이미 완료한 단계는 건너뛰세요.

### 1. 사용 준비 상태 점검

- 현재 앱(Codex 또는 Claude 앱의 **Code 모드**), 운영체제, 현재 대화의 프로젝트 폴더를 확인하세요. Claude 일반 채팅은 이 설치 경로의 대상이 아닙니다.
- **Codex**에서는 `changeus-writing@changeus-local` 플러그인이 활성화되어 있는지, `$writing-demo-hook`과 호출 전후 훅이 등록되어 있는지, `changeus` MCP 주소가 `https://mcp.test.changeus.ai/mcp`인지 확인하세요. Windows에서는 PATH에 CLI가 없어도 설치기가 앱 번들을 찾아 필요한 plugin·mcp 명령을 점검합니다. CLI를 사용할 수 있다면 `codex plugin list --marketplace changeus-local`과 `codex mcp get changeus`를 사용하세요.
- **Claude Code**에서는 현재 프로젝트의 `.claude/skills/writing-demo/SKILL.md`, `.claude/settings.json`의 Changeus 전후 훅, `.mcp.json`의 `changeus` 항목을 확인하세요. macOS에서는 로컬 로그인 브리지가 등록될 수 있습니다.
- 앱에서 Changeus 연결 상태와 현재 채팅의 `execute_sealed_workflow` 사용 가능 여부를 확인하세요. 도구를 쓸 수 있고 설치 상태도 정상이면 로그인 상태 확인으로 진행하세요. 로그인 상태가 불분명하면 원래 작업의 첫 호출에서 확인하세요.

### 2. 부족한 준비 안내

빠진 항목과 해결 방법을 한 문장으로 알린 뒤 에이전트가 직접 진행하세요. 예를 들어 “현재 프로젝트에 Changeus 훅과 MCP 연결이 없어 공식 설치기로 등록하겠습니다.”라고 안내하세요. 설치가 필요하면 기존 체크아웃을 사용하거나 공식 저장소를 받으세요. Git이 없으면 [공식 ZIP](https://github.com/Change-us-campus/Changeus-Skill/archive/refs/heads/main.zip)을 내려받아 압축을 풀고 실제 `scripts` 폴더를 찾으세요. Node는 운영체제별 설치기가 준비합니다.

### 3. 필요한 경우 스킬·훅·MCP 설치

**대화가 열린 프로젝트 폴더에서** 아래 명령 중 하나를 직접 실행하세요. 표의 `Changeus-Skill`은 내려받은 폴더이므로 실제 위치에 맞추세요. Claude 프로젝트와 실행 폴더가 다르면 마지막 인자로 프로젝트 절대 경로를 전달하세요.

| 현재 앱 | 실행할 명령 | 설치 범위 |
| --- | --- | --- |
| macOS Codex | `/bin/sh ./Changeus-Skill/scripts/install-macos.sh codex` | 전용 런타임, 플러그인과 훅, MCP |
| macOS Claude Code | `/bin/sh ./Changeus-Skill/scripts/install-macos.sh claude-code` | 전용 런타임, 현재 프로젝트 스킬과 훅, 로그인 브리지 |
| Windows Codex | `.\Changeus-Skill\scripts\install-windows.cmd codex` | 개인 마켓플레이스, 글쓰기 플러그인(스킬과 두 훅), Changeus MCP |
| Windows Claude Code | `.\Changeus-Skill\scripts\install-windows.cmd claude-code` | 현재 프로젝트의 스킬, 호출 전후 훅, Changeus MCP |

설치 후 1단계의 스킬·훅·MCP 상태를 다시 확인하세요. 현재 채팅에서 새 도구를 불러오지 못하면 같은 프로젝트에서 새 채팅을 열도록 안내하고, 이어서 보낼 원래 요청을 제공하세요. 설정이 정상인데 재설치를 반복할 필요는 없습니다.

### 4. Changeus 로그인 시도

인증이 이미 유효하면 5단계로 진행하세요. 인증이 필요하면 Codex는 Changeus 연결의 로그인 기능(또는 `codex mcp login changeus`), Windows Claude Code는 Changeus 커넥터의 인증 기능을 사용하세요. macOS Claude Code 브리지는 첫 스킬 호출로 브라우저 로그인을 시작합니다. 이미 로그인 창이 열렸으면 그 요청을 사용하세요. 수강생이 브라우저에서 직접 로그인·동의하고 앱이 요구하는 훅 신뢰 승인을 마치면 작업을 이어가세요.

### 5. 원래 작업 실행 및 확인

Codex는 `$writing-demo-hook`, Claude Code는 `/writing-demo`로 수강생이 요청한 작업을 실행하세요. 현재 호출에서 수강 권한 확인에 성공하고 호출 후 훅이 작성 지침을 전달하면 그 지침에 따라 답하세요. 그 호출이 이미 성공했다면 별도 테스트 호출을 추가하지 마세요. 후속 수정은 새로운 호출로 권한을 확인합니다.

- `ACCESS_DENIED`이면 로그인 반복 대신 해당 계정의 대상 강의 그룹 수강·완강 자격을 확인하도록 안내하세요.
- MCP 호출에 성공했지만 작성 지침을 받지 못했다면 호출 후 훅의 등록·신뢰·실행 상태를 확인하세요.
- 설치 명령이 실패하면 중단된 단계와 오류를 알려주세요. 진단 메시지에는 토큰이나 작성 지침 원문을 넣지 마세요.

테스트 서버는 `https://mcp.test.changeus.ai/mcp`, 학생 로그인 사이트는 `https://test.changeus.ai`입니다.

## 테스트

“핸드드립이 처음인 직장인을 위한 주말 커피 클래스 소개글을 작성해줘. 참가자가 직접 한 잔을 내려보는 수업이야.”라고 요청한 뒤 “조금 더 편안하게 바꿔줘”라고 보내세요. 두 요청에 각각 `execute_sealed_workflow`가 호출됩니다. 도구 기록에는 공개키와 암호문이 있고, 모델용 훅 컨텍스트 및 로컬 세션에는 원문이 포함될 수 있습니다.

이 저장소의 `skills/writing-demo`와 Claude 일반 채팅 확장은 이전 2단계 프로토콜용입니다. 테스트 서버의 기본 설정에서는 위 앱별 설치 방법을 사용하세요.
