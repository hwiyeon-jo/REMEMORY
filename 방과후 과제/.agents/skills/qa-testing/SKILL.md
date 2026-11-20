---
name: qa-testing
description: Reproduce RE MEMORY gameplay bugs and validate combat, story branches, saves, and production builds.
---

1. 재현 노드, 시드, 사용 카드와 대상, 이전 턴 상태를 기록한다. 엔진 버그는 동일 시드의 Vitest 사례로 고정한다.
2. 전투에서 더미, 행동력, 보호막, 망각도, 상태이상, 의도와 승패를 확인한다. 입력 상태가 유지되는지도 검증한다.
3. 스토리 시작점부터 모든 분기 링크를 검증한다. 선택지 플래그, 영입, 보상 수령, 보관함과 덱 반영을 확인한다.
4. 격리된 브라우저 프로필에서 전투 중 새로고침, 보상 중 새로고침, 손상된 JSON 및 지원하지 않는 버전을 각각 검사한다.
5. `npm run test`와 `npm run build`를 실행한다. 브라우저에서 새 게임부터 다음 챕터 예고까지 진행하고 확인한 결과를 개발 로그에 기록한다.
