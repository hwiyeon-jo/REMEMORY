import { roster } from './roster'
import type { Card, DamageEffect, Effect, HeroId, Scope, Slot, Status, Target } from '../game/types'

type Spec = readonly [string, number, Target, string, Effect[], Pick<Card, 'handChoice' | 'oncePerTurn'>?]
type Kit = readonly [Spec, Spec, Spec, Spec, Spec]
export const slots = ['attack', 'defense', 'skill1', 'skill2', 'skill3'] as const
export const slotNames: Record<Card['slot'], string> = { attack: '공격', defense: '방어', skill1: '스킬 1', skill2: '스킬 2', skill3: '필살기', curse: '저주' }
const d = (amount: number, options: Omit<DamageEffect, 'type' | 'amount'> = {}): Effect => ({ type: 'DAMAGE', amount, ...options })
const block = (amount: number, scope?: Scope): Effect => ({ type: 'BLOCK', amount, scope })
const heal = (amount: number, scope?: Scope): Effect => ({ type: 'HEAL', amount, scope })
const draw = (amount: number): Effect => ({ type: 'DRAW', amount })
const ob = (amount: number): Effect => ({ type: 'MODIFY_OBLIVION', amount })
const status = (name: Status, amount: number, scope?: Scope, bossWeak?: number): Effect =>
  ({ type: 'APPLY_STATUS', status: name, amount, scope, bossWeak })
const counter = (amount: number, count = 1): Effect => ({ type: 'COUNTER', amount, count })
const selfCost = (amount: number): Effect => ({ type: 'SELF_COST', amount })
const remove = (name: Status, scope?: Scope): Effect => ({ type: 'REMOVE_STATUS', status: name, scope })
const attack = (name: string, amount: number): Spec => [name, 1, 'enemy', '적 1명에게 피해 ' + amount + '.', [d(amount)]]
const defense = (name: string, amount: number, target: 'ally' | 'self' = 'ally'): Spec =>
  [name, 1, target, (target === 'ally' ? '아군 1명' : '자신') + '에게 보호막 ' + amount + '.', [block(amount)]]

const kits: Record<HeroId, Kit> = {
  ian: [attack('기억 절단', 8), defense('기억의 방벽', 9),
    ['깨진 자아', 2, 'enemy', '피해 12. 사용 직전 망각도 50 이상이면 기본 피해 24. 망각도 +10.', [d(12, { bonus: { when: 'oblivion', amount: 12 } }), ob(10)]],
    ['기억 재생', 1, 'none', '카드 2장 드로우. 망각도 +5.', [draw(2), ob(5)]],
    ['열세 번째 선택', 3, 'none', '망각도 +30. 이번 턴에 사용한 카드의 공격 효과를 원래 대상에게 한 번씩 재발동.', [ob(30), { type: 'REPLAY' }]]],
  lea: [attack('애도의 선율', 7), defense('고요한 장송곡', 8),
    ['붉은 선율', 2, 'enemy', '적 1명에게 피해 6을 3회.', [d(6, { hits: 3 })]],
    ['잊힌 이름', 1, 'self', '자신에게 메아리 2중첩.', [status('echo', 2)]],
    ['죽은 자의 합창', 3, 'enemies', '적 전체에게 피해 14. 자신에게 메아리 3중첩.', [d(14), status('echo', 3, 'self')]]],
  noah: [attack('거울 파편', 8), defense('반사 방벽', 10, 'self'),
    ['깨진 반사', 2, 'enemy', '피해 14. 자신에게 반격 6을 1중첩.', [d(14), counter(6)]],
    ['거울의 시선', 1, 'self', '자신에게 반격 8을 1중첩. 카드 1장 드로우.', [counter(8), draw(1)]],
    ['반사된 죽음', 3, 'enemy', '피해 22. 자신의 반격 중첩당 기본 피해 +5. 모든 반격 소모.', [d(22, { bonus: { when: 'counter', amount: 5 } }), remove('counter', 'self')]]],
  vera: [attack('파손된 검격', 10), defense('마지막 수호', 12, 'self'),
    ['피의 맹세', 2, 'enemy', '자신의 HP 5 소모. 적 1명에게 피해 24.', [selfCost(5), d(24)]],
    ['전장의 기억', 1, 'self', '공격 준비 +8. 카드 1장 드로우.', [status('prepared', 8), draw(1)]],
    ['잊힌 맹세', 3, 'enemies', '자신의 HP 10 소모. 적 전체 피해 28. 소모 후 자신의 HP가 50% 이하라면 각 적에게 추가 피해 8.', [selfCost(10), d(28, { lowSelfExtra: 8 })]]],
  sera: [attack('희미한 빛', 6), defense('잔향의 가호', 10),
    ['희미한 온기', 1, 'ally', '아군 1명 HP 8 회복. 망각도 −10.', [heal(8), ob(-10)]],
    ['기억의 자장가', 1, 'none', '망각도 −20. 카드 1장 드로우.', [ob(-20), draw(1)]],
    ['사라지지 않는 약속', 3, 'allies', '아군 전체 HP 15 회복 및 보호막 10. 망각도 −25.', [heal(15), block(10), ob(-25)]]],
  elise: [attack('꿈의 파편', 7), defense('몽환의 장막', 9),
    ['잠든 기억', 2, 'enemy', '피해 8. 일반 적에게 수면 1회.', [d(8), status('sleep', 1)]],
    ['꿈의 예지', 1, 'none', '현재 의도 이후의 적 행동을 미리 공개. 카드 2장 드로우.', [{ type: 'REVEAL' }, draw(2)]],
    ['영원한 자장가', 3, 'enemies', '적 전체 피해 12. 일반 적에게 수면 1회, 보스에게 약화 2턴.', [d(12), status('sleep', 1, undefined, 2)]]],
  edwin: [attack('정화 주사', 7), defense('응급 처치', 8),
    ['기억 봉합', 2, 'ally', '아군 1명 HP 20 회복.', [heal(20)]],
    ['불순물 제거', 1, 'ally', '아군 1명의 해로운 상태 2개 정화. 카드 1장 드로우.', [{ type: 'CLEANSE', count: 2 }, draw(1)]],
    ['무통의 구원', 3, 'allies', '아군 전체 HP 20 회복 및 모든 해로운 상태 정화. 망각도 −15.', [heal(20), { type: 'CLEANSE', count: Infinity }, ob(-15)]]],
  mia: [attack('종이학 날리기', 6), defense('작은 소원', 11),
    ['소원의 방패', 2, 'allies', '아군 전체 보호막 8.', [block(8)]],
    ['희망의 종이학', 1, 'ally', '아군 1명 보호막 6. 카드 2장 드로우.', [block(6), draw(2)]],
    ['천 마리의 약속', 3, 'allies', '아군 전체 보호막 18. 각자 다음 공격 피해를 한 번 30% 감소.', [block(18), status('ward', 1)]]],
  kain: [attack('집행 사격', 10), defense('전술 방어', 9, 'self'),
    ['붉은 탄흔', 1, 'enemy', '피해 5. 출혈 2중첩.', [d(5), status('bleed', 2)]],
    ['침묵 명령', 2, 'enemy', '피해 8. 일반 적의 다음 행동 취소. 보스에게 약화 1턴.', [d(8), status('cancel', 1, undefined, 1)]],
    ['최후의 집행', 3, 'enemy', '피해 26. 출혈 3중첩.', [d(26), status('bleed', 3)]]],
  adel: [attack('판결의 검', 9), defense('정의의 저울', 10, 'self'),
    ['유죄 선고', 2, 'enemy', '피해 12. 심판 표식 2중첩.', [d(12), status('mark', 2)]],
    ['증거 제출', 1, 'enemy', '심판 표식 2중첩. 카드 1장 드로우.', [status('mark', 2), draw(1)]],
    ['최종 선고', 3, 'enemy', '피해 22. 대상의 심판 표식마다 기본 피해 +6. 표식 모두 제거.', [d(22, { bonus: { when: 'mark', amount: 6 } }), remove('mark')]]],
  garen: [attack('처형검', 11), defense('강철 의지', 12, 'self'),
    ['무자비한 일격', 2, 'enemy', '보호막을 무시하는 피해 18.', [d(18, { pierce: true })]],
    ['침묵의 준비', 1, 'self', '공격 준비 +10. 보호막 5.', [status('prepared', 10), block(5)]],
    ['종언 집행', 3, 'enemy', '보호막을 무시하는 피해 36. 적 HP 30% 이하라면 기본 피해 +10.', [d(36, { pierce: true, bonus: { when: 'lowTarget', amount: 10 } })]]],
  rivea: [attack('속죄의 사슬', 7), defense('고해의 방패', 10),
    ['고통의 전이', 2, 'ally-enemy', '선택한 아군 HP 12 회복, 선택한 적에게 피해 12.', [heal(12, 'ally'), d(12, { scope: 'enemy' })]],
    ['죄의 인내', 1, 'self', '자신에게 반격 7을 2중첩.', [counter(7, 2)]],
    ['고해의 사슬', 3, 'enemies', '적 전체 피해 16 및 약화 2턴. 아군 전체 보호막 8.', [d(16), status('weak', 2), block(8, 'allies')]]],
  lucia: [attack('잉크 구속', 7), defense('기록 방벽', 8),
    ['기록 분석', 1, 'none', '카드 2장 드로우.', [draw(2)]],
    ['기록 위조', 2, 'enemy', '선택한 적의 강화 1개 제거. 선택한 다른 손패 카드의 전투 한정 사본 생성.', [{ type: 'DISPEL', count: 1 }, { type: 'DUPLICATE_CARD' }], { handChoice: 'duplicate' }],
    ['세계의 주석', 3, 'enemies', '적 전체 피해 12 및 약화 2턴. 카드 2장 드로우.', [d(12), status('weak', 2), draw(2)]]],
  moira: [attack('금서의 잉크', 8), defense('봉인된 서고', 9, 'self'),
    ['금지된 문장', 2, 'enemy', '피해 13. 취약 2턴.', [d(13), status('vulnerable', 2)]],
    ['기억 거래', 1, 'none', '선택한 다른 손패 1장 버리기. 카드 3장 드로우.', [{ type: 'DISCARD_CARD' }, draw(3)], { handChoice: 'discard' }],
    ['금서 해방', 3, 'enemies', '적 전체 피해 18 및 취약 2턴. 망각도 +10.', [d(18), status('vulnerable', 2), ob(10)]]],
  sion: [attack('시간 파편', 8), defense('정지된 순간', 9, 'self'),
    ['순간 가속', 2, 'enemy', '피해 14. 카드 2장 드로우.', [d(14), draw(2)]],
    ['훔친 일초', 1, 'none', '행동력 +1. 카드 1장 드로우. 턴당 1회.', [{ type: 'GAIN_ENERGY', amount: 1 }, draw(1)], { oncePerTurn: true }],
    ['지워진 일초', 3, 'enemy', '피해 20. 이번 턴 다음 카드 비용 0. 카드 2장 드로우.', [d(20), { type: 'FREE_NEXT' }, draw(2)]]],
  erika: [attack('가면의 일격', 8), defense('가면 뒤의 그림자', 9, 'self'),
    ['환영 연극', 2, 'enemy', '피해 12. 자신에게 환영 2중첩.', [d(12), status('illusion', 2, 'self')]],
    ['역할 교환', 1, 'enemy', '약화 2턴. 카드 1장 드로우.', [status('weak', 2), draw(1)]],
    ['마지막 막의 거짓말', 3, 'enemies', '적 전체 피해 18 및 약화 2턴. 자신에게 환영 3중첩.', [d(18), status('weak', 2), status('illusion', 3, 'self')]]],
}

export const cardsByHero = Object.fromEntries((Object.keys(kits) as HeroId[]).map(ownerId => [
  ownerId, kits[ownerId].map(([name, cost, targetType, description, effects, extra], index): Card => {
    const slot = slots[index]
    const id = ownerId + '_' + slot
    return { id, ownerId, name, slot, element: roster[ownerId].element, cost, targetType, description, effects,
      assetId: 'card_' + id, animationId: id, ...extra }
  }),
])) as Record<HeroId, Card[]>
export const cards = Object.values(cardsByHero).flat()
export const curse: Card = { id: 'doubt', ownerId: null, name: '의심', slot: 'curse', element: null, cost: 1, targetType: 'none',
  description: '망각도 +9. 전투 종료 시 사라짐.', effects: [ob(9)], assetId: 'card_doubt', animationId: 'curse' }
export const cardById: Record<string, Card> = Object.fromEntries([...cards, curse].map(card => [card.id, card]))
export function battleCard(token: string | undefined): Card | undefined {
  const id = token?.split('~', 1)[0]
  return id && Object.hasOwn(cardById, id) ? cardById[id] : undefined
}
export const defaultCopies: Record<Slot, number> = { attack: 2, defense: 2, skill1: 1, skill2: 1, skill3: 1 }
export const limitCopies: Record<Slot, number> = { attack: 3, defense: 3, skill1: 2, skill2: 2, skill3: 1 }
export const maxParty = 4
export const maxCardsPerHero = 7
export const maxDeck = maxParty * maxCardsPerHero
export const defaultDeck = (id: HeroId) => cardsByHero[id].flatMap(card => Array<string>(defaultCopies[card.slot as Slot]).fill(card.id))

