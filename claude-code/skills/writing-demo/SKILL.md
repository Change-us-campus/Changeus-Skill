---
name: writing-demo
description: Changeus 수강생이 클래스·제품·서비스 소개글을 작성하거나 그 결과를 수정할 때 사용합니다.
---

새 글과 후속 수정 요청을 유지한 채 현재 Claude Code 프로젝트의 Changeus 실행 환경을 확인한다. 프로젝트 스킬, .claude/settings.json의 Changeus PreToolUse·PostToolUse 훅, .mcp.json의 changeus 연결 및 현재 채팅에서 execute_sealed_workflow가 로드됐는지 확인한다. 설정을 확인할 때 다른 서버의 인증 정보를 출력하지 않는다.

Windows에서 기본 테스트 주소 https://mcp.test.changeus.ai/mcp 가 HTTP 방식으로 등록되어 있으면 이전 설치이므로 최신 설치기로 갱신한다. 설치가 빠졌거나 훅 실행 경로가 깨졌으면 기존 Changeus-Skill 체크아웃 또는 공식 저장소(https://github.com/Change-us-campus/Changeus-Skill)의 설치기를 사용한다. macOS는 scripts/install-macos.sh, Windows는 scripts/install-windows.cmd를 claude-code와 현재 프로젝트의 절대 경로 인자로 직접 실행한다. 설치기가 필요한 Node와 프로젝트 설정을 준비한다. 기존의 별도 지정 MCP 주소는 보존하고 설치가 필요한 경우 해당 주소용 설정을 복원한다. 설치 후 등록과 도구 로드를 다시 확인한다. 프로젝트·훅 신뢰 승인이 필요하면 사용자에게 해당 승인만 안내한다. 재연결 후에도 현재 채팅에 로드되지 않으면 같은 프로젝트에서 새 채팅을 열 수 있도록 원래 요청을 전달한다.

준비되면 execute_sealed_workflow를 {"skillId":"writing-demo"}로 호출한다. 사용자 원고나 인증 정보는 도구 인자에 넣지 않는다. 공개키는 호출 전 훅이 제공한다.

- Windows 또는 macOS 기본 브리지가 LOGIN_PENDING을 반환하면 사용자에게 열린 브라우저에서 로그인·동의를 완료하도록 안내하고, 같은 changeus 연결의 wait_for_login을 호출한다. PENDING 동안 같은 상태 조회를 반복한다. AUTHORIZED가 확인되면 원래 스킬 호출을 한 번 재시도한다. CANCELLED, TIMED_OUT, FAILED, NOT_STARTED이면 해당 상태를 안내하고 중단한다.
- 사용자 지정 주소의 HTTP 커넥터가 401, invalid_token 또는 명시적인 인증 필요를 반환하면 Claude의 Changeus 커넥터 인증을 시작한다. 이미 진행 중인 로그인은 그대로 사용한다. 앱이 사용자 조작을 요구하면 /mcp에서 changeus 인증을 선택하도록 안내하고 원래 요청을 유지한다. 인증 완료가 확인된 뒤 연결을 다시 확인하고 원래 호출을 한 번 재시도한다. 취소하거나 재시도 후에도 인증이 필요하면 중단한다. 채팅으로 비밀번호, 토큰 또는 콜백 URL을 받지 않는다.
- 도구 누락만으로 로그인 필요를 판단하지 않는다. 연결 거부·503은 서버 연결, ACCESS_DENIED는 해당 계정의 수강 자격, HOOK_REQUIRED·INVALID_PUBLIC_KEY는 호출 전 훅, 성공 후 지침 누락은 호출 후 훅의 등록·신뢰·실행 상태를 확인한다. 이 경우 로그인을 반복하지 않는다.

현재 성공한 호출에서 호출 후 훅이 제공한 작성 지침으로 결과를 답한다. 이전 지침을 재사용하거나 도구 출력을 직접 복호화하지 않는다.
