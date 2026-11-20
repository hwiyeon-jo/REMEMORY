# RE:MEMORY 개발 지침

RE:MEMORY는 네메시스의 결락을 조사하는 한국어 싱글플레이 덱빌딩 RPG다. React, TypeScript strict, Vite, Tailwind CSS, React Router, Zustand, Vitest와 브라우저 LocalStorage를 사용한다.

- `src/data`에서 카드, 적, 스토리, 에셋을 관리한다. 저장에 쓰이는 ID를 바꿀 때는 버전 호환성을 검토한다.
- `src/game`에는 DOM과 저장소에 독립적인 규칙을 둔다. 전투 함수는 기존 상태를 수정하지 않는다. 셔플에는 상태에 포함된 시드를 사용한다.
- `src/store.ts`는 저장과 화면 흐름을 연결한다. 전투 중 상태는 메모리에만 보관한다. 보상 노드에는 승리 직후 체크포인트를 기록한다.
- `src/ui`는 입력과 표시를 담당한다. 카드 비용, 대상의 생존 여부, 결과 판정은 엔진에서 검증한다.
- 이미지 경로는 에셋 레지스트리에서 바꾼다. 비어 있거나 로딩이 실패한 항목은 기본 도형으로 표시한다.
- 규칙 변경 시 인접한 Vitest 테스트를 갱신한다. 완료 전에 테스트와 프로덕션 빌드를 실행하고, 영향을 받는 화면 흐름을 확인한다.

[프로젝트 스킬](SKILLS.md) · [전투 규칙](docs/COMBAT_RULES.md) · [에셋 연결](docs/ASSET_GUIDE.md)
