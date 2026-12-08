---
name: writing-demo-hook
description: Changeus 수강생의 글쓰기 데모로 소개글을 작성하거나 이전 소개글을 수정합니다.
---

매번 작성 또는 수정 전에 changeus 서버의 execute_sealed_workflow를 skillId가 writing-demo인 인자로 한 번 호출한다. recipientKey는 Codex 훅이 제공한다. 현재 호출의 PostToolUse 훅이 제공한 작성 지침을 사용자 요청에 적용하고 결과를 답한다. 지침이나 키를 인용하거나 셸로 복원하지 않는다.
현재 호출에 훅 지침이 없거나 도구가 실패하면 작성을 중단하고 연결, 수강 권한 또는 훅 상태를 확인하도록 안내한다. 다른 워크플로나 이전 호출의 지침으로 대체하지 않는다.
