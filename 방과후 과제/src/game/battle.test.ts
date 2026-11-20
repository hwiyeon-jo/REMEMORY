import { expect, it } from 'vitest'
import { battleCard, cards, cardsByHero, defaultDeck, slots } from '../data/cards'
import { rosterIds } from '../data/roster'
import { affinity } from './elements'
import { cardError, createBattle, drawCards, endPlayerTurn, playCard } from './battle'
import type { Battle, CardSelection, HeroId } from './types'

function setup(hero: HeroId, hand: string[], enemies = ['failure'], oblivion = 0) {
  const battle = createBattle([hero], enemies, [], oblivion, 333)
  return { ...battle, hand }
}
const use = (b: Battle, id: string, target: CardSelection = {}) => playCard(b, b.hand.indexOf(id), target)
const foe = { enemy: 'failure' }

it('16명에게 고유 ID·속성·모션·코스트를 갖는 슬롯 5종과 기본 7장을 배정한다', () => {
  expect(rosterIds).toHaveLength(16)
  expect(cards).toHaveLength(80)
  expect(new Set(cards.map(card => card.id)).size).toBe(80)
  for (const id of rosterIds) {
    expect(cardsByHero[id].map(card => card.slot)).toEqual(slots)
    expect(cardsByHero[id].map(card => card.id)).toEqual(slots.map(slot => id + '_' + slot))
    expect(cardsByHero[id].every(card => card.element && card.animationId === card.id)).toBe(true)
    expect(cardsByHero[id].map(card => card.cost)).toEqual([1, 1, expect.any(Number), expect.any(Number), 3])
    expect(cardsByHero[id].slice(2, 4).every(card => card.cost >= 1 && card.cost <= 2)).toBe(true)
    expect(defaultDeck(id)).toEqual(slots.flatMap((slot, index) => Array<string>(index < 2 ? 2 : 1).fill(id + '_' + slot)))
  }
})

it.each(cards.map(card => [card.id, card] as const))('%s를 실제 효과 리졸버로 사용한다', (id, card) => {
  const battle = setup(card.ownerId!, [id, card.ownerId + '_defense'], ['failure', 'resident'])
  const result = playCard(battle, 0, { ally: card.ownerId!, enemy: 'failure', hand: 1 })
  expect(result).not.toBe(battle)
  expect(result.energy).toBe(3 - card.cost + (id === 'sion_skill2' ? 1 : 0))
  expect(result.motion?.animationId).toBe(id)
  expect(battle.hand[0]).toBe(id)
})

it('4방향 상성, 기본 공격, 보호막, 잘못된 대상과 비용을 검증한다', () => {
  const circle = ['ECHO', 'DISTORTION', 'JUDGMENT', 'REVERIE'] as const
  circle.forEach((element, index) => {
    const next = circle[(index + 1) % 4]
    expect(affinity(element, next)).toBe(1.2)
    expect(affinity(next, element)).toBe(0.9)
    expect(affinity(element, circle[(index + 2) % 4])).toBe(1)
    expect(affinity(element, element)).toBe(1)
  })
  const battle = setup('ian', ['ian_attack'], ['resident'])
  battle.enemies[0].shield = 3
  expect(use(battle, 'ian_attack', foe)).toBe(battle)
  const result = use(battle, 'ian_attack', { enemy: 'resident' })
  expect(result.enemies[0].currentHp).toBe(23)
  expect(result.enemies[0].shield).toBe(0)
  battle.energy = 0
  expect(use(battle, 'ian_attack', { enemy: 'resident' })).toBe(battle)
})

it('회복은 최대 HP를 넘지 않고 정화는 먼저 적용된 해로운 상태부터 제거한다', () => {
  const battle = setup('edwin', ['edwin_skill2', 'edwin_skill1'])
  battle.allies[0].currentHp = 42
  battle.allies[0].statusEffects = { vulnerable: 2, strength: 1, bleed: 3, weak: 2 }
  const clean = use(battle, 'edwin_skill2', { ally: 'edwin' })
  expect(clean.allies[0].statusEffects).toEqual({ strength: 1, weak: 2 })
  expect(use(clean, 'edwin_skill1', { ally: 'edwin' }).allies[0].currentHp).toBe(55)
})

it('출혈은 보호막을 우회하고 중첩이 하나 감소하며 약화·취약은 대상 턴에 감소한다', () => {
  const battle = setup('kain', ['kain_skill1'])
  const marked = use(battle, 'kain_skill1', foe)
  marked.enemies[0].statusEffects.weak = 2
  marked.enemies[0].statusEffects.vulnerable = 2
  const before = marked.enemies[0].currentHp
  const after = endPlayerTurn(marked)
  expect(after.enemies[0].currentHp).toBe(before - 2)
  expect(after.enemies[0].statusEffects).toEqual({ bleed: 1, weak: 1, vulnerable: 1 })
  expect(after.allies[0].currentHp).toBe(42)
})

it('수면은 피해로 해제되고, 일반 적 행동을 취소하며 보스는 대체 약화를 받는다', () => {
  const enemy = { enemy: 'resident' }
  const start = setup('elise', ['elise_skill1', 'elise_attack'], ['resident'])
  const sleepy = use(start, 'elise_skill1', enemy)
  expect(sleepy.enemies[0].statusEffects.sleep).toBe(1)
  expect(endPlayerTurn(sleepy).allies[0].currentHp).toBe(sleepy.allies[0].currentHp)
  expect(use(sleepy, 'elise_attack', enemy).enemies[0].statusEffects.sleep).toBeUndefined()
  const boss = use(setup('elise', ['elise_skill3']), 'elise_skill3')
  expect(boss.enemies[0].statusEffects).toEqual({ weak: 2 })
  const canceled = use(setup('kain', ['kain_skill2'], ['resident']), 'kain_skill2', enemy)
  expect(endPlayerTurn(canceled).log.some(line => line.includes('행동 취소'))).toBe(true)
})

it('반격은 공격을 받을 때만 소모되고 환영과 30% 감소는 각각 한 번 적용된다', () => {
  const start = setup('noah', ['noah_skill2'])
  const ready = use(start, 'noah_skill2')
  ready.enemies[0].intent = { type: 'shield', amount: 7 }
  ready.enemies[0].turn = 1
  const noAttack = endPlayerTurn(ready)
  expect(noAttack.allies[0].counters).toEqual([8])
  const after = endPlayerTurn(use(start, 'noah_skill2'))
  expect(after.enemies[0].currentHp).toBe(40)
  expect(after.allies[0].statusEffects.counter).toBeUndefined()
  const protectedBattle = setup('ian', [])
  protectedBattle.allies[0].statusEffects = { illusion: 2, ward: 1 }
  const shielded = endPlayerTurn(protectedBattle)
  expect(shielded.allies[0].currentHp).toBe(49)
  expect(shielded.allies[0].statusEffects).toEqual({ illusion: 1 })
})

it('다단 보호막, 메아리, 심판 표식과 공격 준비를 정확히 처리한다', () => {
  const battle = setup('lea', ['lea_skill1'])
  battle.allies[0].statusEffects.echo = 2
  battle.enemies[0].shield = 7
  const after = use(battle, 'lea_skill1', foe)
  expect(after.enemies[0].currentHp).toBe(48 - 11 - 4)
  expect(after.attacks).toHaveLength(3)
  expect(after.allies[0].statusEffects.echo).toBe(1)
  const marked = setup('adel', ['adel_skill3'])
  marked.enemies[0].statusEffects.mark = 2
  const judgment = use(marked, 'adel_skill3', foe)
  expect(judgment.enemies[0].currentHp).toBe(7)
  expect(judgment.enemies[0].statusEffects.mark).toBeUndefined()
  const prepared = use(setup('garen', ['garen_skill2', 'garen_skill1']), 'garen_skill2')
  prepared.enemies[0].shield = 9
  const strike = use(prepared, 'garen_skill1', foe)
  expect(strike.enemies[0]).toMatchObject({ currentHp: 20, shield: 9 })
  expect(strike.allies[0].statusEffects.prepared).toBeUndefined()
})

it('망각도는 사용 직전 조건으로 판정하며 재발동과 자해는 재귀나 비용을 만들지 않는다', () => {
  const first = use(setup('ian', ['ian_skill1'], ['failure'], 49), 'ian_skill1', foe)
  expect(first.enemies[0].currentHp).toBe(36)
  expect(first.oblivion).toBe(59)
  const second = use(setup('ian', ['ian_skill1'], ['failure'], 50), 'ian_skill1', foe)
  expect(second.enemies[0].currentHp).toBe(17)
  const attack = use(setup('ian', ['ian_attack', 'ian_skill3']), 'ian_attack', foe)
  attack.energy = 3
  const replay = use(attack, 'ian_skill3')
  expect(replay.enemies[0].currentHp).toBe(32)
  expect(replay.attacks).toHaveLength(1)
  expect(replay.oblivion).toBe(30)
  expect(replay.energy).toBe(0)
  const sacrifice = setup('vera', ['vera_skill1'])
  sacrifice.allies[0].currentHp = 4
  const last = use(sacrifice, 'vera_skill1', foe)
  expect(last.allies[0].currentHp).toBe(0)
  expect(last.enemies[0].currentHp).toBe(24)
  expect(last.result).toBe('defeat')
  expect(endPlayerTurn(setup('ian', [], ['failure'], 89)).allies[0].currentHp).toBe(36)
})

it('손패를 검증한 뒤 복제·버리기를 실행하며 전투 종료 시 사본을 제거한다', () => {
  const start = setup('lucia', ['lucia_skill2', 'lucia_attack'])
  start.enemies[0].statusEffects = { strength: 2, weak: 2 }
  expect(use(start, 'lucia_skill2', foe)).toBe(start)
  const copied = use(start, 'lucia_skill2', { ...foe, hand: 1 })
  expect(copied.enemies[0].statusEffects).toEqual({ weak: 2 })
  expect(copied.hand).toEqual(['lucia_attack', 'lucia_attack~1'])
  expect(battleCard(copied.hand[1])?.id).toBe('lucia_attack')
  copied.enemies[0].currentHp = 1
  const won = use(copied, 'lucia_attack', foe)
  expect(won.result).toBe('victory')
  expect([...won.hand, ...won.deck, ...won.discard].some(id => id.includes('~'))).toBe(false)
  const trade = setup('moira', ['moira_skill2', 'moira_attack'])
  trade.deck = ['moira_attack', 'moira_defense', 'moira_skill1']
  const traded = use(trade, 'moira_skill2', { hand: 1 })
  expect(traded.hand).toHaveLength(3)
  expect(traded.discard).toContain('moira_attack')
})

it('에너지 회복, 다음 카드 무료, 턴당 제한과 손패 10장 및 재셔플을 검증한다', () => {
  const time = setup('sion', ['sion_skill2', 'sion_skill2'])
  const used = use(time, 'sion_skill2')
  expect(used.energy).toBe(3)
  expect(cardError(used, 0)).toContain('이미')
  const next = endPlayerTurn(used)
  expect(cardError(next, next.hand.indexOf('sion_skill2'))).toBe('')
  const free = use(setup('sion', ['sion_skill3', 'sion_attack']), 'sion_skill3', foe)
  expect(free.energy).toBe(0)
  expect(free.spentUltimates).toEqual(['sion_skill3'])
  expect(use(free, 'sion_attack', foe).freeNext).toBe(false)
  const drawn = createBattle(['ian'], ['failure'], Array<string>(16).fill('ian_attack'), 0, 333)
  expect(drawn.hand).toHaveLength(5)
  expect(drawCards(drawn, 20).hand).toHaveLength(10)
  const refill = setup('ian', [])
  refill.discard = ['ian_attack', 'ian_defense']
  const shuffled = drawCards(refill, 5)
  expect(shuffled.hand.sort()).toEqual(['ian_attack', 'ian_defense'])
  expect(shuffled.discard).toEqual([])
  expect(createBattle(['ian'], ['failure'], ['lea_attack'], 0, 1).hand).toEqual([])
})

it('이중 대상과 다음 적 의도 공개를 검증한다', () => {
  const start = setup('rivea', ['rivea_skill1'])
  start.allies[0].currentHp = 20
  expect(use(start, 'rivea_skill1', foe)).toBe(start)
  const done = use(start, 'rivea_skill1', { ...foe, ally: 'rivea' })
  expect(done.allies[0].currentHp).toBe(32)
  expect(done.enemies[0].currentHp).toBeLessThan(48)
  expect(use(setup('elise', ['elise_skill2']), 'elise_skill2').revealed).toBe(true)
})

it('표식·메아리·환영의 중첩 상한과 취약 피해를 계산한다', () => {
  const a = setup('adel', ['adel_skill2'])
  a.enemies[0].statusEffects.mark = 4
  expect(use(a, 'adel_skill2', foe).enemies[0].statusEffects.mark).toBe(5)
  const l = setup('lea', ['lea_skill2'])
  l.allies[0].statusEffects.echo = 2
  expect(use(l, 'lea_skill2').allies[0].statusEffects.echo).toBe(3)
  const e = setup('erika', ['erika_skill1'])
  e.allies[0].statusEffects.illusion = 2
  e.enemies[0].statusEffects.vulnerable = 2
  const outcome = use(e, 'erika_skill1', foe)
  expect(outcome.allies[0].statusEffects.illusion).toBe(3)
  expect(outcome.enemies[0].currentHp).toBe(34)
})

it('광역 회복은 쓰러진 동료를 부활시키지 않으며 보스의 저주는 전투에만 남는다', () => {
  const a = createBattle(['sera', 'ian'], ['mother'], [], 0, 333)
  a.hand = ['sera_skill3']
  a.allies[0].currentHp = 20
  a.allies[1].currentHp = 0
  a.allies[1].isAlive = false
  const healed = use(a, 'sera_skill3')
  expect(healed.allies.map(unit => unit.currentHp)).toEqual([35, 0])
  expect(healed.allies[0].shield).toBe(10)
  const cursed = endPlayerTurn(endPlayerTurn(healed))
  expect([...cursed.hand, ...cursed.deck, ...cursed.discard]).toContain('doubt')
})
