import { expect, it } from 'vitest'
import { battleCard, cards, cardsByHero, defaultDeck, slots } from '../data/cards'
import { rosterIds } from '../data/roster'
import { opponents } from '../data/actors'
import { affinity } from './elements'
import { advanceEnemyTurn, baseEnergy, beginEnemyTurn, cardCost, cardError, createBattle, drawCards, endPlayerTurn, groupHealth, playCard, previewCardDamage } from './battle'
import type { Battle, CardSelection, HeroId } from './types'

function setup(hero: HeroId, hand: string[], enemies = ['failure'], oblivion = 0) {
  const battle = createBattle([hero], enemies, [], oblivion, 333)
  return { ...battle, hand }
}
const use = (b: Battle, id: string, target: CardSelection = {}) => playCard(b, b.hand.indexOf(id), target)
const foe = { enemy: 'failure' }

it('승급의 공격력과 방어력은 카드에 더해지고 생명력은 공용 HP에 포함된다', () => {
  const make = (rank: number) => ({
    ...createBattle(['ian', 'sera'], ['failure'], [], 0, 333, ['ian'], { ian: rank }),
    hand: ['ian_attack', 'ian_defense'],
  })
  const base = make(0)
  const upgraded = make(2)
  expect(groupHealth(upgraded.allies).max - groupHealth(base.allies).max).toBe(65)
  expect(groupHealth(upgraded.allies).hp).toBe(groupHealth(upgraded.allies).max)
  expect(previewCardDamage(upgraded, 0)!.hp - previewCardDamage(base, 0)!.hp).toBe(15)
  expect(playCard(base, 0).enemies[0].currentHp - playCard(upgraded, 0).enemies[0].currentHp).toBe(15)
  expect(playCard(upgraded, 1).allies[0].shield - playCard(base, 1).allies[0].shield).toBe(13)
})

it('일반 적은 기본 공격만 사용하고 보스는 페이즈별 특수 행동을 유지한다', () => {
  for (const [id, enemy] of Object.entries(opponents)) {
    if (enemy.phaseTwo) {
      expect([...enemy.actions, ...enemy.phaseTwo].some(action => action.type !== 'attack')).toBe(true)
      continue
    }
    expect(enemy.actions.every(action => action.type === 'attack')).toBe(true)
    const battle = setup('ian', [], [id])
    const after = advanceEnemyTurn(beginEnemyTurn(battle))
    expect(after.enemyTurn?.action).toMatchObject({ actor: id, target: 'ian', type: 'attack' })
  }
})

it('스킬의 현재 전투 피해는 망각도, 상성, 보호막과 광역 대상을 실제 사용과 동일하게 처리한다', () => {
  const battle = setup('lucia', ['lucia_skill3'], ['failure', 'resident'], 55)
  battle.enemies[0].shield = 5
  const before = structuredClone(battle)
  const preview = previewCardDamage(battle, 0)
  expect(battle).toEqual(before)
  const after = playCard(battle, 0)
  expect(preview).toEqual({
    hp: groupHealth(battle.enemies).hp - groupHealth(after.enemies).hp,
    shields: [{ id: 'failure', name: battle.enemies[0].name, shield: 5 }],
  })
  expect(previewCardDamage({ ...battle, energy: 0 }, 0)).toBeNull()
})

it('양 진영은 공용 HP가 남은 동안 전원이 행동하며 고갈되면 동시에 쓰러진다', () => {
  const battle = createBattle(['ian', 'sera'], ['resident', 'patient'], [], 0, 333)
  battle.hand = ['ian_attack']
  battle.enemies[0].currentHp = 1
  battle.enemies[1].currentHp = 14
  battle.allies[0].currentHp = 1
  battle.allies[1].currentHp = 12
  const attacked = playCard(battle, 0)
  expect(groupHealth(attacked.enemies).hp).toBe(5)
  expect(attacked.enemies.every(unit => unit.isAlive)).toBe(true)
  const enemyPhase = advanceEnemyTurn(beginEnemyTurn(attacked))
  expect(enemyPhase.allies.every(unit => unit.isAlive)).toBe(true)
  const defeated = advanceEnemyTurn(enemyPhase)
  expect(defeated.result).toBe('defeat')
  expect(defeated.allies.every(unit => !unit.isAlive)).toBe(true)
  const victory = playCard({ ...attacked, hand: ['ian_attack'] }, 0)
  expect(victory.result).toBe('victory')
  expect(victory.enemies.every(unit => !unit.isAlive)).toBe(true)
})

it('스킬 모션 메타데이터에 적중, 회복 및 광역 위치를 기록한다', () => {
  const ian = setup('ian', ['ian_skill1'], ['failure', 'resident'])
  expect(use(ian, 'ian_skill1').motion).toMatchObject({
    actor: 'ian', animationId: 'ian_skill1', targets: ['failure'], impactTargets: ['failure'],
  })
  const sera = { ...createBattle(['ian', 'sera'], ['failure'], [], 0, 333), hand: ['sera_skill1'] }
  expect(use(sera, 'sera_skill1').motion?.targets).toEqual(['ian', 'sera'])
  const lucia = setup('lucia', ['lucia_skill3'], ['failure', 'resident'])
  expect(use(lucia, 'lucia_skill3').motion).toMatchObject({
    actor: 'lucia', area: true, targets: ['failure', 'resident'], impactTargets: ['failure', 'resident'],
  })
  const lethal = setup('lucia', ['lucia_skill3'], ['failure', 'resident'])
  lethal.enemies[0].currentHp = 1
  lethal.enemies[1].currentHp = 1
  expect(use(lethal, 'lucia_skill3').motion?.impactTargets).toEqual(['failure'])
  const replay = setup('ian', ['ian_skill3'])
  expect(use(replay, 'ian_skill3').motion?.impactTargets).toEqual([])
  replay.hand.push('ian_attack')
  expect(use(use(replay, 'ian_attack'), 'ian_skill3').motion?.impactTargets).toEqual(['failure'])
  expect(playCard(ian, 12)).toBe(ian)
})

it('이안의 필살기 타격 표시는 재발동으로 실제 소모한 체력과 보호막을 기록한다', () => {
  const base = setup('ian', ['ian_attack', 'ian_skill3'])
  const before = use(base, 'ian_attack')
  before.enemies[0].shield = 2
  const after = use(before, 'ian_skill3')
  expect(after.motion?.impactDamage).toEqual({
    hp: before.enemies[0].currentHp - after.enemies[0].currentHp,
    shield: 2,
  })
  expect(after.motion?.impactDamage?.hp).toBeGreaterThan(0)
  const empty = setup('ian', ['ian_skill3'])
  expect(use(empty, 'ian_skill3').motion?.impactDamage).toEqual({ hp: 0, shield: 0 })
})

function armed(hero: HeroId, hand: string[], enemy = 'failure', oblivion = 0) {
  return { ...createBattle([hero], [enemy], [], oblivion, 333, [hero]), hand }
}

it('장착한 무기의 생명력, 공격력, 방어력이 전투에 적용된다', () => {
  const ian = armed('ian', ['ian_attack'])
  expect(use(ian, 'ian_attack', foe).enemies[0].currentHp).toBe(31)
  const sera = armed('sera', ['sera_defense'])
  expect(sera.allies[0].maxHp).toBe(64)
  const noah = armed('noah', ['noah_defense'])
  expect(use(noah, 'noah_defense').allies[0].shield).toBe(19)
})

it('이안 무기는 최초 망각도 50에서만 드로우와 공격 준비를 발동한다', () => {
  const ian = armed('ian', ['ian_skill1', 'ian_skill2'], 'failure', 40)
  ian.deck = Array<string>(6).fill('ian_attack')
  const crossed = use(ian, 'ian_skill1', foe)
  expect(crossed.oblivion).toBe(50)
  expect(crossed.hand).toHaveLength(4)
  expect(crossed.allies[0].statusEffects.prepared).toBe(8)
  expect(use(crossed, 'ian_skill2').allies[0].statusEffects.prepared).toBe(8)
})

it('루시아 무기는 임시 복제본 한 장의 이번 턴 비용만 낮춘다', () => {
  const lucia = armed('lucia', ['lucia_skill2', 'lucia_attack'])
  lucia.deck = ['lucia_defense', 'lucia_skill1']
  const copied = use(lucia, 'lucia_skill2', { ...foe, hand: 1 })
  const token = copied.hand.find(id => id.includes('~'))!
  expect(copied.hand).toHaveLength(4)
  expect(cardCost(copied, battleCard(token)!, token)).toBe(0)
  expect(cardCost(copied, battleCard('lucia_attack')!)).toBe(1)
  const next = endPlayerTurn(copied)
  expect(cardCost(next, battleCard(token)!, token)).toBe(1)
})

it('엘리제 무기의 수면 취소 보상은 다음 아군 턴부터 적용된다', () => {
  const elise = armed('elise', ['elise_skill1'], 'resident')
  elise.deck = Array<string>(8).fill('elise_attack')
  const sleepy = use(elise, 'elise_skill1', { enemy: 'resident' })
  const action = advanceEnemyTurn(beginEnemyTurn(sleepy))
  expect(action.enemyTurn?.action?.type).toBe('cancel')
  expect(action.hand).toHaveLength(0)
  const next = advanceEnemyTurn(action)
  expect(next.energy).toBe(baseEnergy + 1)
  expect(next.hand).toHaveLength(8)
})

it('카인의 추가 출혈과 에리카의 환영 복구는 턴당 한 번만 발동한다', () => {
  const kain = armed('kain', ['kain_skill1', 'kain_skill1'])
  const first = use(kain, 'kain_skill1', foe)
  expect(first.enemies[0].statusEffects.bleed).toBe(5)
  expect(use(first, 'kain_skill1', foe).enemies[0].statusEffects.bleed).toBe(7)
  const erika = { ...armed('erika', ['erika_skill1']), enemies: createBattle(['ian'], ['failure', 'resident'], [], 0, 333).enemies }
  const illusion = use(erika, 'erika_skill1', foe)
  const attacked = advanceEnemyTurn(beginEnemyTurn(illusion))
  expect(attacked.allies[0].statusEffects.illusion).toBe(2)
  expect(attacked.allies[0].shield).toBe(10)
  expect(advanceEnemyTurn(attacked).allies[0].statusEffects.illusion).toBe(1)
})

it('적군 턴에서 적이 한 명씩 행동한 뒤에만 아군 턴 드로우를 시작한다', () => {
  const start = setup('ian', ['ian_attack'], ['failure', 'resident'])
  const enemyTurn = beginEnemyTurn(start)
  expect(enemyTurn.hand).toEqual([])
  expect(enemyTurn.discard).toContain('ian_attack')
  expect(enemyTurn.allies[0].currentHp).toBe(52)
  expect(playCard(enemyTurn, 0, foe)).toBe(enemyTurn)
  const first = advanceEnemyTurn(enemyTurn)
  expect(first.enemyTurn?.action).toEqual({ actor: 'failure', type: 'attack', target: 'ian', amount: 8 })
  expect(first.allies[0].currentHp).toBe(44)
  const second = advanceEnemyTurn(first)
  expect(second.enemyTurn?.action?.actor).toBe('resident')
  expect(second.turn).toBe(start.turn)
  expect(second.hand).toEqual([])
  const next = advanceEnemyTurn(second)
  expect(next.enemyTurn).toBeNull()
  expect(next.turn).toBe(start.turn + 1)
  expect(next.hand).toContain('ian_attack')
  expect(start.allies[0].currentHp).toBe(52)
})

it('16명에게 고유 ID·속성·모션·코스트를 갖는 슬롯 5종과 기본 12장을 배정한다', () => {
  expect(rosterIds).toHaveLength(16)
  expect(cards).toHaveLength(80)
  expect(new Set(cards.map(card => card.id)).size).toBe(80)
  for (const id of rosterIds) {
    expect(cardsByHero[id].map(card => card.slot)).toEqual(slots)
    expect(cardsByHero[id].map(card => card.id)).toEqual(slots.map(slot => id + '_' + slot))
    expect(cardsByHero[id].every(card => card.element && card.animationId === card.id)).toBe(true)
    expect(cardsByHero[id].map(card => card.cost)).toEqual([1, 1, expect.any(Number), expect.any(Number), 3])
    expect(cardsByHero[id].slice(2, 4).every(card => card.cost >= 1 && card.cost <= 2)).toBe(true)
    expect(defaultDeck(id)).toEqual(slots.flatMap((slot, index) => Array<string>(index < 2 ? 3 : 2).fill(id + '_' + slot)))
  }
})

it.each(cards.map(card => [card.id, card] as const))('%s를 실제 효과 리졸버로 사용한다', (id, card) => {
  const battle = setup(card.ownerId!, [id, card.ownerId + '_defense'], ['failure', 'resident'])
  const result = playCard(battle, 0, { ally: card.ownerId!, enemy: 'failure', hand: 1 })
  expect(result).not.toBe(battle)
  expect(result.energy).toBe(baseEnergy - card.cost + (id === 'sion_skill2' ? 1 : 0))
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

it('뒷줄 아군의 보호막으로 선두 아군이 받는 피해를 막는다', () => {
  const battle = createBattle(['ian', 'kain'], ['failure'], [], 0, 333)
  battle.hand = ['kain_defense']
  const shielded = use(battle, 'kain_defense')
  expect(shielded.allies[1].shield).toBe(9)
  const next = endPlayerTurn(shielded)
  expect(next.allies[0].currentHp).toBe(battle.allies[0].currentHp)
  expect(next.allies[1].shield).toBe(0)
  expect(shielded.allies[1].shield).toBe(9)
})

it('회복은 최대 HP를 넘지 않고 정화는 먼저 적용된 해로운 상태부터 제거한다', () => {
  const battle = setup('edwin', ['edwin_skill2', 'edwin_skill1'])
  battle.allies[0].currentHp = 42
  battle.allies[0].statusEffects = { vulnerable: 2, strength: 1, bleed: 3, weak: 2 }
  const clean = use(battle, 'edwin_skill2', { ally: 'edwin' })
  expect(clean.allies[0].statusEffects).toEqual({ strength: 1, weak: 2 })
  expect(use(clean, 'edwin_skill1', { ally: 'edwin' }).allies[0].currentHp).toBe(55)
})

it('아군 지정 없이 전체를 회복·정화하고 공용 보호막은 한 번만 더한다', () => {
  const battle = createBattle(['ian', 'edwin', 'sera'], ['failure'], [], 0, 333)
  battle.hand = ['edwin_skill2', 'sera_skill1', 'ian_defense']
  for (const ally of battle.allies) {
    ally.currentHp -= 15
    ally.statusEffects = { weak: 1, bleed: 2, vulnerable: 1 }
  }
  const healed = use(use(battle, 'edwin_skill2'), 'sera_skill1')
  expect(healed.allies.every(ally => ally.currentHp === ally.maxHp - 7)).toBe(true)
  expect(healed.allies.map(ally => ally.statusEffects)).toEqual(Array.from({ length: 3 }, () => ({ vulnerable: 1 })))
  const protectedParty = use(healed, 'ian_defense')
  expect(protectedParty.allies.reduce((total, ally) => total + ally.shield, 0)).toBe(9)
})

it('고통의 전이는 앞쪽 적에게 자동으로 피해를 주고 모든 아군을 회복한다', () => {
  const battle = createBattle(['ian', 'rivea'], ['failure'], [], 0, 333)
  battle.hand = ['rivea_skill1']
  for (const ally of battle.allies) ally.currentHp -= 14
  const result = use(battle, 'rivea_skill1')
  expect(result.allies.every(ally => ally.currentHp === ally.maxHp - 2)).toBe(true)
  expect(result.enemies[0].currentHp).toBeLessThan(battle.enemies[0].currentHp)
})

it('단일 공격은 적군 공용 HP가 남아 있으면 앞쪽 적을 계속 공격한다', () => {
  const battle = createBattle(['ian'], ['failure', 'resident'], [], 0, 333)
  battle.hand = ['ian_attack', 'ian_attack']
  battle.enemies[0].currentHp = 1
  const first = use(battle, 'ian_attack')
  expect(first.motion?.targets).toEqual([battle.enemies[0].id])
  expect(groupHealth(first.enemies).hp).toBe(23)
  expect(first.enemies.every(enemy => enemy.isAlive)).toBe(true)
  const second = use(first, 'ian_attack')
  expect(second.motion?.targets).toEqual([battle.enemies[0].id])
  expect(groupHealth(second.enemies).hp).toBe(15)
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
  expect(after.motion?.impactHits).toEqual({ failure: 3 })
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

it('Records only resolved strikes, and counts an area strike once per target', () => {
  const lethal = setup('lea', ['lea_skill1'])
  lethal.enemies[0].currentHp = 8
  expect(use(lethal, 'lea_skill1', foe).motion?.impactHits).toEqual({ failure: 2 })
  const area = setup('lucia', ['lucia_skill3'], ['failure', 'resident'])
  expect(use(area, 'lucia_skill3').motion?.impactHits).toEqual({ failure: 1, resident: 1 })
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
  expect(used.energy).toBe(baseEnergy)
  expect(cardError(used, 0)).toContain('이미')
  const next = endPlayerTurn(used)
  expect(cardError(next, next.hand.indexOf('sion_skill2'))).toBe('')
  const free = use(setup('sion', ['sion_skill3', 'sion_attack']), 'sion_skill3', foe)
  expect(free.energy).toBe(baseEnergy - 3)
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

it('꿈의 예지가 다음 적 의도를 공개한다', () => {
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


it('아군 턴마다 기본 행동력 7을 받고 미사용 필살기만 순서대로 유지한다', () => {
  const battle = setup('ian', ['ian_skill3', 'ian_attack', 'ian_skill3~1', 'ian_defense'])
  battle.energy = 1
  battle.deck = Array<string>(5).fill('ian_skill1')
  battle.spentUltimates = ['ian_skill3']
  expect(createBattle(['ian'], ['failure'], [], 0, 333).energy).toBe(7)

  const enemyTurn = beginEnemyTurn(battle)
  expect(enemyTurn.hand).toEqual(['ian_skill3', 'ian_skill3~1'])
  expect(enemyTurn.discard).toEqual(['ian_attack', 'ian_defense', 'ian_skill3'])

  const next = endPlayerTurn(battle)
  expect(next.energy).toBe(7)
  expect(next.hand).toEqual(['ian_skill3', 'ian_skill3~1', ...battle.deck])
})
