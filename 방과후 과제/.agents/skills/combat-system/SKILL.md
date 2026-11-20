---
name: combat-system
description: Modify RE MEMORY card effects, battle state transitions, enemy phases, and status behavior.
---

1. `src/game/types.ts`에서 효과와 대상 타입을 확인하고 `src/data/cards.ts`에 카드 ID 및 설명을 추가한다.
2. 새 효과는 `applyCardEffect`의 타입 분기로 구현한다. 기존 효과는 데이터로 조합한다. 소유자가 쓰러졌거나 행동력이 부족하거나 대상이 유효하지 않으면 입력 상태를 그대로 돌려준다.
3. 출혈과 약화는 각 진영의 턴 경계를 기준으로 감소한다. 보호막, 망각도, 페이즈를 바꿀 때는 [전투 규칙](../../../docs/COMBAT_RULES.md)에 기록한다.
4. 고정 시드로 턴 시작 → 카드 → 적 행동 → 턴 시작을 재현한다. 재셔플, 마지막 적, 마지막 아군, 체력 50% 경계를 테스트한다.
5. 시작 덱과 첫 전투의 자원 소모를 확인한다. 비용 0 드로우·복제의 반복, 보호막 중첩, 보스 전환 직후 의도 표시를 점검하고 테스트를 실행한다.
