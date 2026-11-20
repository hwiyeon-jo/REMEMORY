---
name: story-system
description: Edit RE MEMORY Korean dialogue, branching flags, battle transitions, or chapter progression.
---

1. `src/data/story.ts`에 고유 노드 ID와 챕터를 정한다. 저장된 노드 ID의 호환성을 먼저 확인한다.
2. 대사에는 화자와 본문을 넣고, 선택지는 라벨과 플래그 값 및 다음 ID를 지정한다. 반응이 달라지는 대사는 `alternate`로 분기한다.
3. 자동 적용할 플래그는 `flag` 노드를 사용한다. 동료 영입처럼 보관함이 바뀌는 효과는 `goTo`에서 한 번만 적용한다.
4. 전투 노드에는 등록된 적 ID를, 승리 다음 보상 노드에는 카드 ID를 넣는다. 분기마다 챕터와 다음 노드가 맞는지 확인한다.
5. `validateStory`로 누락, 순환, 미도달 노드를 검사하고 선택지 양쪽의 기록과 저장 후 위치를 확인한다.
