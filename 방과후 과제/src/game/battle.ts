import { affinity } from './elements'
import { battleCard, cardById } from '../data/cards'
import { makeEnemy, makeHero } from '../data/actors'
import type { Battle, Card, CardSelection, DamageEffect, Effect, Enemy, HeroId, Scope, Status, Unit } from './types'

export const maxHand = 10
export const clampOblivion = (value: number) => Math.max(0, Math.min(100, value))
export const statusNames: Record<Status, string> = {
  bleed: '출혈', strength: '강화', weak: '약화', vulnerable: '취약', sleep: '수면', cancel: '행동 취소',
  mark: '심판 표식', echo: '메아리', counter: '반격', illusion: '환영', ward: '피해 감소', prepared: '공격 준비',
}
const harmful: Status[] = ['bleed', 'weak', 'vulnerable', 'sleep', 'cancel', 'mark']
const caps: Partial<Record<Status, number>> = { mark: 5, echo: 3, illusion: 3, ward: 1, sleep: 1, cancel: 1 }
const count = (unit: Unit, status: Status) => unit.statusEffects[status] ?? 0

export function oblivionTier(value: number) {
  if (value >= 80) return { attack: 1.6, incoming: 1.3, drain: 3, label: '붕괴' }
  if (value >= 50) return { attack: 1.3, incoming: 1.15, drain: 0, label: '불안정' }
  return { attack: 1, incoming: 1, drain: 0, label: '안정' }
}

function shuffle(battle: Battle, pile: string[]) {
  const shuffled = [...pile]
  for (let index = shuffled.length - 1; index > 0; index--) {
    battle.seed = (Math.imul(battle.seed, 1664525) + 1013904223) >>> 0
    const other = battle.seed % (index + 1)
    const previous = shuffled[index]
    shuffled[index] = shuffled[other]
    shuffled[other] = previous
  }
  return shuffled
}

function drawInto(battle: Battle, amount: number) {
  for (let index = 0; index < amount && battle.hand.length < maxHand; index++) {
    if (!battle.deck.length && battle.discard.length) {
      battle.deck = shuffle(battle, battle.discard)
      battle.discard = []
    }
    const card = battle.deck.pop()
    if (!card) break
    battle.hand.push(card)
  }
}

export function drawCards(state: Battle, amount: number) {
  if (state.result !== 'playing') return state
  const next = structuredClone(state)
  drawInto(next, amount)
  return next
}

function health(unit: Unit, value: number) {
  unit.currentHp = Math.max(0, Math.min(unit.maxHp, value))
  unit.isAlive = unit.currentHp > 0
}
function removeStatus(unit: Unit, status: Status) {
  delete unit.statusEffects[status]
  if (status === 'counter') delete unit.counters
}
function applyStatus(unit: Unit, status: Status, amount: number) {
  if (unit.isAlive) unit.statusEffects[status] = Math.min(caps[status] ?? Infinity, count(unit, status) + amount)
}
function decrement(unit: Unit, status: Status) {
  const remaining = count(unit, status) - 1
  if (remaining <= 0) removeStatus(unit, status)
  else unit.statusEffects[status] = remaining
}
function hit(target: Unit, damage: number, pierce = false) {
  const blocked = pierce ? 0 : Math.min(target.shield, damage)
  const before = target.currentHp
  target.shield -= blocked
  health(target, before - damage + blocked)
  const dealt = before - target.currentHp
  if (dealt > 0) removeStatus(target, 'sleep')
  return { dealt, blocked }
}
function fixedDamage(battle: Battle, target: Unit, amount: number, label: string, pierce: boolean) {
  const result = hit(target, amount, pierce)
  battle.log.push(target.name + ' · ' + label + ' ' + result.dealt)
}
function damage(battle: Battle, actor: Unit, target: Unit, amount: number, fromParty: boolean, pierce = false) {
  const tier = oblivionTier(battle.oblivion)
  const weak = count(actor, 'weak') ? 0.75 : 1
  const vulnerable = count(target, 'vulnerable') ? 1.25 : 1
  const mark = 1 + count(target, 'mark') / 10
  const illusion = count(target, 'illusion') ? 0.5 : 1
  const ward = count(target, 'ward') ? 0.7 : 1
  const raw = Math.round((amount + count(actor, 'strength')) * weak * vulnerable * mark *
    (fromParty ? tier.attack : tier.incoming) * affinity(actor.element, target.element) * illusion * ward)
  if (illusion < 1) decrement(target, 'illusion')
  if (ward < 1) decrement(target, 'ward')
  const { dealt, blocked } = hit(target, raw, pierce)
  battle.log.push(actor.name + ' → ' + target.name + ' · 피해 ' + dealt + (blocked ? ' (보호막 ' + blocked + ')' : ''))
  if (!fromParty && count(target, 'counter')) {
    const reflected = target.counters?.shift() ?? 0
    decrement(target, 'counter')
    if (reflected > 0) fixedDamage(battle, actor, reflected, '반격', false)
  }
  return dealt
}

export function enemyIntent(enemy: Enemy) {
  const phase = enemy.phaseTwo && enemy.currentHp <= enemy.maxHp / 2 ? 2 : 1
  const pattern = phase === 2 ? enemy.phaseTwo! : enemy.actions
  return { phase, intent: pattern[(phase === enemy.phase ? enemy.turn : 0) % pattern.length] }
}
export function followingIntent(enemy: Enemy) {
  return enemyIntent({ ...enemy, turn: enemy.turn + 1 }).intent
}
function refreshEnemy(enemy: Enemy) {
  const next = enemyIntent(enemy)
  if (next.phase !== enemy.phase) enemy.turn = 0
  Object.assign(enemy, next)
}

function checkBattleResult(battle: Battle) {
  if (!battle.allies.some(unit => unit.isAlive)) battle.result = 'defeat'
  else if (!battle.enemies.some(unit => unit.isAlive)) battle.result = 'victory'
  if (battle.result === 'playing') return
  for (const pile of ['hand', 'deck', 'discard', 'spentUltimates'] as const) {
    battle[pile] = battle[pile].filter(id => !id.includes('~') && id !== 'doubt')
  }
  for (const unit of [...battle.allies, ...battle.enemies]) {
    unit.statusEffects = {}
    delete unit.counters
  }
  battle.freeNext = false
  battle.used = []
  battle.attacks = []
  battle.revealed = false
  battle.log.push(battle.result === 'victory' ? '전투에서 승리했다.' : '기록이 끊겼다.')
}
function tickBleed(battle: Battle, unit: Unit) {
  const stacks = count(unit, 'bleed')
  if (!stacks || !unit.isAlive) return
  fixedDamage(battle, unit, stacks, '출혈', true)
  decrement(unit, 'bleed')
}
function tickDurations(unit: Unit) {
  for (const status of ['weak', 'vulnerable'] as const) if (count(unit, status)) decrement(unit, status)
}
function startPlayerTurn(battle: Battle) {
  battle.turn++
  battle.energy = 3
  battle.freeNext = false
  battle.used = []
  battle.attacks = []
  battle.revealed = false
  const drain = oblivionTier(battle.oblivion).drain
  for (const ally of battle.allies.filter(unit => unit.isAlive)) {
    ally.shield = 0
    tickBleed(battle, ally)
    if (ally.isAlive && drain) fixedDamage(battle, ally, drain, '망각 피해', true)
  }
  checkBattleResult(battle)
  if (battle.result === 'playing') {
    drawInto(battle, 5)
    battle.log.push('아군 턴 ' + battle.turn)
  }
}

export function createBattle(party: HeroId[], enemies: string[], deck: string[], oblivion: number, seed: number): Battle {
  const battle: Battle = { allies: party.map(makeHero), enemies: enemies.map(makeEnemy), deck: [],
    hand: [], discard: [], spentUltimates: [], energy: 0, turn: 0, oblivion: clampOblivion(oblivion), seed,
    nextCopy: 0, freeNext: false, used: [], attacks: [], revealed: false, motion: null, result: 'playing', log: [] }
  battle.deck = shuffle(battle, deck.filter(id => {
    const owner = Object.hasOwn(cardById, id) ? cardById[id].ownerId : null
    return !!owner && party.includes(owner)
  }))
  startPlayerTurn(battle)
  return battle
}

export const cardCost = (battle: Battle, card: Card) => battle.freeNext ? 0 : card.cost
export function cardError(battle: Battle, index: number) {
  const card = battleCard(battle.hand[index])
  if (!Number.isInteger(index) || battle.result !== 'playing' || !card) return '사용 가능한 카드가 없습니다.'
  const actor = battle.allies.find(unit => unit.isAlive && (!card.ownerId || unit.id === card.ownerId))
  if (!actor) return '카드 소유자가 쓰러졌습니다.'
  if (count(actor, 'sleep') || count(actor, 'cancel')) return '카드 소유자가 행동할 수 없습니다.'
  if (card.oncePerTurn && battle.used.includes(card.id)) return '이번 턴에 이미 사용했습니다.'
  if (cardCost(battle, card) > battle.energy) return '행동력이 부족합니다.'
  if (card.handChoice && battle.hand.length < 2) return '다른 손패가 필요합니다.'
  return ''
}

function selectTargets(battle: Battle, actor: Unit, card: Card, selection: CardSelection) {
  const enemy = battle.enemies.find(unit => unit.id === selection.enemy && unit.isAlive)
  const ally = battle.allies.find(unit => unit.id === selection.ally && unit.isAlive)
  const targetType = card.targetType
  if ((targetType === 'enemy' || targetType === 'ally-enemy') && !enemy) return null
  if ((targetType === 'ally' || targetType === 'ally-enemy') && !ally) return null
  const scopes = { self: [actor], enemies: battle.enemies, allies: battle.allies, enemy: enemy ? [enemy] : [], ally: ally ? [ally] : [] }
  const primary: Scope = targetType === 'none' || targetType === 'ally-enemy' ? 'self' : targetType
  return (scope?: Scope) => scopes[scope ?? primary].filter(unit => unit.isAlive)
}

interface Context {
  battle: Battle
  actor: Unit
  originalOblivion: number
  targets: NonNullable<ReturnType<typeof selectTargets>>
  chosenToken?: string
  dealt: Map<Unit, number>
  preparation: number
}

function damageCard(effect: DamageEffect, ctx: Context) {
  const { battle, actor } = ctx
  for (const target of ctx.targets(effect.scope)) {
    let bonus = 0
    const rule = effect.bonus
    if (rule?.when === 'oblivion' && ctx.originalOblivion >= 50) bonus = rule.amount
    if (rule?.when === 'counter') bonus = rule.amount * count(actor, 'counter')
    if (rule?.when === 'mark') bonus = rule.amount * count(target, 'mark')
    if (rule?.when === 'lowTarget' && target.currentHp <= target.maxHp * 0.3) bonus = rule.amount
    const base = effect.amount + bonus
    for (let index = 0; index < (effect.hits ?? 1) && target.isAlive; index++) {
      const amount = base + (index === 0 ? ctx.preparation : 0)
      ctx.dealt.set(target, (ctx.dealt.get(target) ?? 0) + damage(battle, actor, target, amount, true, effect.pierce))
      battle.attacks.push({ actor: actor.id, target: target.id, amount: base, pierce: effect.pierce })
    }
    if (target.isAlive && effect.lowSelfExtra && actor.currentHp <= actor.maxHp / 2) {
      ctx.dealt.set(target, (ctx.dealt.get(target) ?? 0) + damage(battle, actor, target, effect.lowSelfExtra, true))
      battle.attacks.push({ actor: actor.id, target: target.id, amount: effect.lowSelfExtra })
    }
  }
}

function replay(battle: Battle) {
  for (const action of battle.attacks) {
    const actor = battle.allies.find(unit => unit.id === action.actor && unit.isAlive)
    const target = battle.enemies.find(unit => unit.id === action.target && unit.isAlive)
    if (actor && target) damage(battle, actor, target, action.amount, true, action.pierce)
  }
}

function applyCardEffect(effect: Effect, ctx: Context) {
  const { battle, actor } = ctx
  switch (effect.type) {
    case 'DAMAGE': damageCard(effect, ctx); break
    case 'BLOCK': for (const unit of ctx.targets(effect.scope)) unit.shield += effect.amount; break
    case 'HEAL': for (const unit of ctx.targets(effect.scope)) health(unit, unit.currentHp + effect.amount); break
    case 'DRAW': drawInto(battle, effect.amount); break
    case 'GAIN_ENERGY': battle.energy += effect.amount; break
    case 'MODIFY_OBLIVION': battle.oblivion = clampOblivion(battle.oblivion + effect.amount); break
    case 'SELF_COST': fixedDamage(battle, actor, effect.amount, 'HP 소모', true); break
    case 'APPLY_STATUS':
      for (const unit of ctx.targets(effect.scope)) {
        if ((effect.status === 'sleep' || effect.status === 'cancel') && battle.enemies.some(enemy => enemy.id === unit.id && enemy.phaseTwo)) {
          if (effect.bossWeak) applyStatus(unit, 'weak', effect.bossWeak)
        } else applyStatus(unit, effect.status, effect.amount)
      }
      break
    case 'REMOVE_STATUS': for (const unit of ctx.targets(effect.scope)) removeStatus(unit, effect.status); break
    case 'CLEANSE':
    case 'DISPEL':
      for (const unit of ctx.targets(effect.scope)) {
        const eligible = (Object.keys(unit.statusEffects) as Status[]).filter(status => harmful.includes(status) === (effect.type === 'CLEANSE'))
        eligible.slice(0, effect.count).forEach(status => removeStatus(unit, status))
      }
      break
    case 'COUNTER':
      actor.counters = [...(actor.counters ?? []), ...Array<number>(effect.count).fill(effect.amount)]
      applyStatus(actor, 'counter', effect.count)
      break
    case 'DUPLICATE_CARD':
      if (ctx.chosenToken && battle.hand.length < maxHand) battle.hand.push(battleCard(ctx.chosenToken)!.id + '~' + ++battle.nextCopy)
      break
    case 'DISCARD_CARD': break // The chosen card is discarded atomically before effects begin.
    case 'REVEAL': battle.revealed = true; break
    case 'FREE_NEXT': battle.freeNext = true; break
    case 'REPLAY': replay(battle); break
  }
}

export function playCard(state: Battle, index: number, selection: CardSelection = {}) {
  if (cardError(state, index)) return state
  const card = battleCard(state.hand[index])!
  const choice = selection.hand
  if (card.handChoice && (choice === undefined || !Number.isInteger(choice) || choice === index || !battleCard(state.hand[choice]))) return state
  const battle = structuredClone(state)
  const actor = battle.allies.find(unit => unit.isAlive && (!card.ownerId || unit.id === card.ownerId))!
  const targets = selectTargets(battle, actor, card, selection)
  if (!targets) return state
  const [token] = battle.hand.splice(index, 1)
  const adjusted = choice === undefined ? -1 : choice - Number(choice > index)
  const chosenToken = card.handChoice ? battle.hand[adjusted] : undefined
  if (card.handChoice === 'discard') battle.discard.push(...battle.hand.splice(adjusted, 1))
  battle.energy -= cardCost(battle, card)
  battle.freeNext = false
  battle.used.push(card.id)
  battle.motion = { actor: actor.id, animationId: card.animationId, serial: (battle.motion?.serial ?? 0) + 1 }
  battle.log.push(card.name + ' 사용')
  const attacking = card.effects.some(effect => effect.type === 'DAMAGE')
  const preparation = attacking ? count(actor, 'prepared') : 0
  if (preparation) removeStatus(actor, 'prepared')
  const echo = attacking && count(actor, 'echo') > 0
  if (echo) decrement(actor, 'echo')
  const ctx: Context = { battle, actor, targets, chosenToken, dealt: new Map(), preparation, originalOblivion: battle.oblivion }
  for (const effect of card.effects) applyCardEffect(effect, ctx)
  if (echo) for (const [target, dealt] of ctx.dealt) {
    if (target.isAlive && dealt > 0) fixedDamage(battle, target, Math.round(dealt * 0.4), '메아리', true)
  }
  if (card.slot === 'skill3') battle.spentUltimates.push(token)
  else battle.discard.push(token)
  battle.enemies.forEach(refreshEnemy)
  checkBattleResult(battle)
  return battle
}

function executeEnemyTurn(battle: Battle) {
  for (const enemy of battle.enemies.filter(unit => unit.isAlive)) {
    enemy.shield = 0
    tickBleed(battle, enemy)
    if (!enemy.isAlive) continue
    refreshEnemy(enemy)
    const target = battle.allies.find(unit => unit.isAlive)
    if (!target) break
    const { type, amount } = enemy.intent
    if (count(enemy, 'sleep') || count(enemy, 'cancel')) {
      const reason = count(enemy, 'cancel') ? 'cancel' : 'sleep'
      decrement(enemy, reason)
      battle.log.push(enemy.name + ' · ' + statusNames[reason] + '로 행동하지 못했다.')
    } else {
      switch (type) {
        case 'attack': damage(battle, enemy, target, amount, false); break
        case 'shield': enemy.shield += amount; battle.log.push(enemy.name + ' · 보호막 ' + amount); break
        case 'strength': applyStatus(enemy, 'strength', amount); battle.log.push(enemy.name + ' · 공격 강화 ' + amount); break
        case 'curse': battle.discard.push(...Array<string>(amount).fill('doubt')); battle.log.push(enemy.name + ' · 의심 ' + amount + '장 추가'); break
        case 'weak': applyStatus(target, 'weak', amount); battle.log.push(target.name + ' · 약화 ' + amount + '턴'); break
      }
    }
    tickDurations(enemy)
    enemy.turn++
    refreshEnemy(enemy)
  }
}

export function endPlayerTurn(state: Battle) {
  if (state.result !== 'playing') return state
  const battle = structuredClone(state)
  battle.discard.push(...battle.hand, ...battle.spentUltimates)
  battle.hand = []
  battle.spentUltimates = []
  for (const ally of battle.allies) tickDurations(ally)
  executeEnemyTurn(battle)
  checkBattleResult(battle)
  if (battle.result === 'playing') startPlayerTurn(battle)
  return battle
}
