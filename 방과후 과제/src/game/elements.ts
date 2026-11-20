export const elementInfo = {
  ECHO: { name: '잔향', focus: '기억 재현 · 공격 · 망각도', beats: 'DISTORTION' },
  REVERIE: { name: '몽환', focus: '회복 · 보호막 · 정화', beats: 'ECHO' },
  JUDGMENT: { name: '단죄', focus: '출혈 · 처형 · 방어 관통', beats: 'REVERIE' },
  DISTORTION: { name: '왜곡', focus: '카드 복제 · 디버프 · 행동 조작', beats: 'JUDGMENT' },
} as const

export type Element = keyof typeof elementInfo

export function affinity(attacker: Element, defender: Element) {
  if (elementInfo[attacker].beats === defender) return 1.2
  if (elementInfo[defender].beats === attacker) return 0.9
  return 1
}
