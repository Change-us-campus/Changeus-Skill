# Changeus 수강생용 스킬

구독 중인 앱을 준비한 뒤 이 저장소를 내려받으세요. 글은 사용자의 구독 모델이 작성하며 수강 권한은 매 호출마다 Changeus가 확인합니다.

## 에이전트 실행 순서

수강생이 저장소 주소와 작업을 함께 보내면 아래 순서로 진행하세요. 원래 작업 내용을 기억해 두고, 이미 완료한 단계는 건너뛰세요.

### 1. 사용 준비 상태 점검

- 현재 앱(Codex 또는 Claude 앱의 **Code 모드**), 운영체제, 현재 대화의 프로젝트 폴더를 확인하세요. Claude 일반 채팅은 이 설치 경로의 대상이 아닙니다.
- **Windows Codex**에서는 현재 프로젝트의 `.codex/config.toml` 안에 Changeus 프로젝트 플러그인이 활성화되어 있는지, 앱이 스킬·전후 훅·`changeus` MCP를 표시하는지 확인하세요. 설치 대상은 이 대화의 프로젝트 루트입니다.
- **macOS Codex**에서는 `changeus-writing@changeus-local` 활성화와 `changeus` MCP 등록 상태를 확인하세요.
- **Claude Code**에서는 현재 프로젝트의 `.claude/skills/writing-demo/SKILL.md`, `.claude/settings.json`의 Changeus 전후 훅, `.mcp.json`의 `changeus` 항목을 확인하세요. 기본 테스트 서버는 Windows와 macOS 모두 stdio 로그인 브리지로 등록합니다. Windows에 기본 테스트 주소가 HTTP로 등록되어 있으면 아래 설치기를 다시 실행하세요.
- 앱에서 Changeus 연결 상태와 현재 채팅의 `execute_sealed_workflow` 사용 가능 여부를 확인하세요. 도구를 쓸 수 있고 설치 상태도 정상이면 로그인 상태 확인으로 진행하세요. 로그인 상태가 불분명하면 원래 작업의 첫 호출에서 확인하세요.

### 2. 부족한 준비 안내

빠진 항목과 해결 방법을 한 문장으로 알린 뒤 에이전트가 직접 진행하세요. 예를 들어 “현재 프로젝트에 Changeus 훅과 MCP 연결이 없어 공식 설치기로 등록하겠습니다.”라고 안내하세요. 설치가 필요하면 기존 체크아웃을 사용하거나 공식 저장소를 받으세요. Git이 없으면 [공식 ZIP](https://github.com/Change-us-campus/Changeus-Skill/archive/refs/heads/main.zip)을 내려받아 압축을 풀고 실제 `scripts` 폴더를 찾으세요. Node는 운영체제별 설치기가 준비합니다.

### 3. 필요한 경우 스킬·훅·MCP 설치

**대화가 열린 프로젝트 폴더에서** 아래 명령 중 하나를 직접 실행하세요. 표의 `Changeus-Skill`은 내려받은 폴더이므로 실제 위치에 맞추세요. Claude 프로젝트와 실행 폴더가 다르면 마지막 인자로 프로젝트 절대 경로를 전달하세요.

| 현재 앱 | 실행할 명령 | 설치 범위 |
| --- | --- | --- |
| macOS Codex | `/bin/sh ./Changeus-Skill/scripts/install-macos.sh codex` | 전용 런타임, 플러그인과 훅, MCP |
| macOS Claude Code | `/bin/sh ./Changeus-Skill/scripts/install-macos.sh claude-code` | 전용 런타임, 현재 프로젝트 스킬과 훅, 로그인 브리지 |
| Windows Codex | `.\Changeus-Skill\scripts\install-windows.cmd codex` | 프로젝트 전용 마켓플레이스, 글쓰기 스킬·두 훅·Changeus MCP |
| Windows Claude Code | `.\Changeus-Skill\scripts\install-windows.cmd claude-code` | 현재 프로젝트의 스킬, 호출 전후 훅, 로그인 브리지 |

**Windows Codex 최초 설치와 재설치** 모두 현재 대화의 프로젝트 루트에서 위 Windows Codex 명령을 실행하세요. 마켓플레이스 등록은 설치기가 담당합니다. 저장소를 내려받은 하위 폴더로 이동하면 그 폴더가 별도 설치 대상이 됩니다. 설정을 삭제한 뒤에는 현재 프로젝트의 카탈로그, 플러그인 매니페스트, 스킬, 훅, MCP 정의와 활성화 설정을 설치기로 다시 준비하세요.

Windows Codex에서는 작업 폴더 안의 `.changeus/`에 패키지와 필요한 Node 런타임을 준비하고 `.codex/config.toml`에 프로젝트 전용 구성을 기록합니다. 전역 CLI 설치·등록 명령을 실행하지 마세요. 앱에 프로젝트 신뢰 또는 훅 승인 요청이 표시되면 사용자에게 안내하세요. 프로젝트 보안 설정 쓰기가 차단되면 차단된 경로와 필요한 승인을 알리세요. `.changeus/`에는 이 컴퓨터에서 사용할 런타임 경로가 들어가므로 해당 폴더와 생성된 설정 구역은 수강생 간 공유하지 마세요.

#### Windows Codex에서 설치 후 에이전트가 확인할 항목

설치기의 종료 코드 0은 프로젝트 설정 파일 생성과 훅 명령 자체 검사 성공을 뜻합니다. 수강생에게 승인을 요청하기 전에 에이전트가 아래 상태를 확인하세요.

1. **프로젝트 플러그인** — 데스크톱 번들 CLI의 app-server가 지원하면 `plugin/list`의 `cwds`에 **현재 채팅 프로젝트 루트의 절대 경로**를 넣으세요. 해당 프로젝트 마켓플레이스에서 `changeus-writing`의 `installed: true`와 `enabled: true`를 모두 확인하세요. 경로를 생략한 전역 목록에서는 프로젝트 마켓플레이스가 보이지 않을 수 있습니다.
2. **스킬·훅·MCP** — 같은 프로젝트에서 `writing-demo-hook` 스킬, 현재 Changeus 플러그인의 `PreToolUse`와 `PostToolUse` 각 1개, `changeus` MCP 연결 항목이 보이는지 확인하세요. 훅은 `hooks/list`에 같은 `cwds`를 전달해 조회할 수 있습니다. 승인 대기인 훅은 수강생에게 검토를 요청하고, 이미 신뢰된 훅은 로그인 상태 확인으로 넘어가세요.
3. **처음에 누락된 경우** — 설치 대상 경로와 프로젝트 신뢰 상태, 마켓플레이스 로드 오류를 확인하세요. 같은 프로젝트 컨텍스트를 연 뒤 프로젝트 범위로 한 번 더 조회하세요. 여전히 `installed: false`이거나 구성 요소가 빠져 있으면 해당 항목과 오류를 보고하세요. 앱이나 번들 CLI에서 상태를 조회할 수 없으면 “설정 파일 준비 완료, 앱 로드 미확인”으로 안내하세요.

다른 앱에서도 설치 후 1단계의 상태를 다시 확인하세요. 프로젝트에서 로드가 확인됐지만 기존 채팅에 새 도구가 없으면 같은 프로젝트에서 새 채팅을 열도록 안내하고 원래 요청을 제공하세요.

### 4. Changeus 로그인 시도

인증이 이미 유효하면 5단계로 진행하세요. 인증이 필요하면 Codex는 앱에 표시된 Changeus 연결의 로그인 기능, 사용자 지정 HTTP 서버를 쓰는 Claude Code는 Changeus 커넥터의 인증 기능을 사용하세요. Windows와 macOS의 기본 Claude Code 브리지는 인증이 필요한 첫 호출에서 브라우저를 열고, 스킬은 같은 연결에서 로그인 완료를 기다린 뒤 원래 작업을 한 번 재시도합니다. 이전 버전이 설치된 Claude Code 프로젝트에는 위 설치기를 다시 실행해 프로젝트 스킬과 브리지를 함께 갱신하세요. 이미 로그인 창이 열렸으면 그 요청을 사용하세요. 수강생이 브라우저에서 직접 로그인·동의하고 앱이 요구하는 훅 신뢰 승인을 마치면 작업을 이어가세요.

### 5. 원래 작업 실행 및 확인

Codex는 `$writing-demo-hook`, Claude Code는 `/writing-demo`로 수강생이 요청한 작업을 실행하세요. 현재 호출에서 수강 권한 확인에 성공하고 호출 후 훅이 작성 지침을 전달하면 그 지침에 따라 답하세요. 그 호출이 이미 성공했다면 별도 테스트 호출을 추가하지 마세요. 후속 수정은 새로운 호출로 권한을 확인합니다.

- `HOOK_REQUIRED`이면 수강 권한은 통과했지만 실제 MCP 요청에 공개키가 없었습니다. 같은 채팅에서 승인을 반복하기 전에 현재 프로젝트의 설치기를 다시 실행해 호출 전 훅 명령 자체 검사 결과를 확인하세요. 검사가 통과하면 Codex의 훅 목록에서 **현재 프로젝트 플러그인 버전**의 PreToolUse와 PostToolUse가 활성·신뢰 상태인지 확인하세요. 다음 스킬 호출의 활동 기록에서 PreToolUse 실행 여부, 종료 상태, 실제 MCP 도구 이름을 확인하세요. 호출 입력에서는 `recipientKey` 필드 유무만 확인하세요. 자체 검사는 앱 내부에서 훅이 호출됐다는 증거가 아닙니다.
- `ACCESS_DENIED`이면 로그인 반복 대신 해당 계정의 대상 강의 그룹 수강·완강 자격을 확인하도록 안내하세요.
- MCP 호출에 성공했지만 작성 지침을 받지 못했다면 호출 후 훅의 등록·신뢰·실행 상태를 확인하세요.
- 설치 명령이 실패하면 중단된 단계와 오류를 알려주세요. 진단 메시지에는 토큰이나 작성 지침 원문을 넣지 마세요.

테스트 서버는 `https://mcp.test.changeus.ai/mcp`, 학생 로그인 사이트는 `https://test.changeus.ai`입니다.

## 테스트

“핸드드립이 처음인 직장인을 위한 주말 커피 클래스 소개글을 작성해줘. 참가자가 직접 한 잔을 내려보는 수업이야.”라고 요청한 뒤 “조금 더 편안하게 바꿔줘”라고 보내세요. 두 요청에 각각 `execute_sealed_workflow`가 호출됩니다. 도구 기록에는 공개키와 암호문이 있고, 모델용 훅 컨텍스트 및 로컬 세션에는 원문이 포함될 수 있습니다.

이 저장소의 `skills/writing-demo`와 Claude 일반 채팅 확장은 이전 2단계 프로토콜용입니다. 테스트 서버의 기본 설정에서는 위 앱별 설치 방법을 사용하세요.

Windows Claude Code용 번들은 브리지 또는 의존성 변경 시 저장소 루트에서 `npm ci --prefix claude-desktop`과 `node claude-desktop/pack.mjs claude-desktop/windows-bridge.zip`으로 갱신합니다.
