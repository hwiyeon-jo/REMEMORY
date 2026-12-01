import { cinematicSequences } from '../data/ultimateDirection'
import { affinity } from './elements'
import { battleCard, cardById } from '../data/cards'
import { makeEnemy, makeHero } from '../data/actors'
import type { EnemyBalance } from '../data/actors'
import { promotionStats, type HeroPromotions } from '../data/roster'
import { signatureWeapons } from '../data/weapons'
import type { Battle, Card, CardSelection, DamageEffect, Effect, Enemy, HeroId, Scope, Status, Unit } from './types'

export const baseEnergy = 7
export const maxHand = 10
export const retainsAtTurnEnd = (token: string) => battleCard(token)?.slot === 'skill3'
export const clampOblivion = (value: number) => Math.max(0, Math.min(100, value))
export const statusNames: Record<Status, string> = {
  bleed: '출혈', strength: '강화', weak: '약화', vulnerable: '취약', sleep: '수면', cancel: '행동 취소',
  mark: '심판 표식', echo: '메아리', counter: '반격', illusion: '환영', ward: '피해 감소', prepared: '공격 준비',
}
const harmful: Status[] = ['bleed', 'weak', 'vulnerable', 'sleep', 'cancel', 'mark']
export const isHarmfulStatus = (status: Status) => harmful.includes(status)
const caps: Partial<Record<Status, number>> = { mark: 5, echo: 3, illusion: 3, ward: 1, sleep: 1, cancel: 1 }
const count = (unit: Unit, status: Status) => unit.statusEffects[status] ?? 0
function weaponBonus(unit: Unit, stat: (typeof signatureWeapons)[HeroId]['stat']) {
  const weapon = unit.weapon && signatureWeapons[unit.weapon]
  return weapon && weapon.stat === stat ? weapon.bonus : 0
}
function triggerWeapon(battle: Battle, unit: Unit, owner: HeroId, oncePerBattle = false) {
  const marker = oncePerBattle ? 0 : battle.turn
  if (unit.weapon !== owner || !unit.isAlive || battle.weaponTriggers[owner] === marker) return false
  battle.weaponTriggers[owner] = marker
  return true
}

function ianWeapon(battle: Battle) {
  const ian = battle.allies.find(unit => unit.weapon === 'ian')
  if (battle.oblivion < 50 || !ian || !triggerWeapon(battle, ian, 'ian', true)) return
  drawInto(battle, 3)
  applyStatus(ian, 'prepared', 8)
}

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
    battle.cardsDrawn++
  }
}

export function drawCards(state: Battle, amount: number) {
  if (state.result !== 'playing') return state
  const next = structuredClone(state)
  drawInto(next, amount)
  return next
}

export function groupHealth(units: readonly Unit[]) {
  return {
    hp: units.reduce((sum, unit) => sum + unit.currentHp, 0),
    max: units.reduce((sum, unit) => sum + unit.maxHp, 0),
  }
}
function sideOf(battle: Battle, unit: Unit) {
  return battle.allies.includes(unit) ? battle.allies : battle.enemies
}
function hpRatio(battle: Battle, unit: Unit) {
  const { hp, max } = groupHealth(sideOf(battle, unit))
  return hp / max
}
function changeHealth(battle: Battle, target: Unit, delta: number) {
  const side = sideOf(battle, target)
  const { hp, max } = groupHealth(side)
  if (hp === 0) return 0
  const next = Math.max(0, Math.min(max, hp + delta))
  let remaining = next - hp
  // Unit values hold portions of the pool for hit feedback. Only the total determines survival.
  for (const unit of [target, ...side.filter(member => member !== target)]) {
    const applied = Math.max(-unit.currentHp, Math.min(unit.maxHp - unit.currentHp, remaining))
    unit.currentHp += applied
    remaining -= applied
    unit.isAlive = next > 0
  }
  return next - hp
}
function removeStatus(unit: Unit, status: Status) {
  delete unit.statusEffects[status]
  if (status === 'counter') delete unit.counters
  if (status === 'sleep') delete unit.sleepSource
}
function applyStatus(unit: Unit, status: Status, amount: number) {
  if (unit.isAlive) unit.statusEffects[status] = Math.min(caps[status] ?? Infinity, count(unit, status) + amount)
}
function decrement(unit: Unit, status: Status) {
  const remaining = count(unit, status) - 1
  if (remaining <= 0) removeStatus(unit, status)
  else unit.statusEffects[status] = remaining
}
function hit(battle: Battle, target: Unit, damage: number, pierce = false) {
  let blocked = 0
  if (!pierce) {
    const defenders = battle.allies.includes(target) ? battle.allies : [target]
    for (const defender of defenders) {
      const absorbed = Math.min(defender.shield, damage - blocked)
      defender.shield -= absorbed
      blocked += absorbed
      if (blocked === damage) break
    }
  }
  const dealt = -changeHealth(battle, target, blocked - damage)
  if (dealt > 0) removeStatus(target, 'sleep')
  return { dealt, blocked }
}
function fixedDamage(battle: Battle, target: Unit, amount: number, label: string, pierce: boolean) {
  const result = hit(battle, target, amount, pierce)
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
  const { dealt, blocked } = hit(battle, target, raw, pierce)
  battle.log.push(actor.name + ' → ' + target.name + ' · 피해 ' + dealt + (blocked ? ' (보호막 ' + blocked + ')' : ''))
  if (!fromParty && illusion < 1 && triggerWeapon(battle, target, 'erika')) {
    target.shield += 10
    applyStatus(target, 'illusion', 1)
  }
  if (!fromParty && count(target, 'counter')) {
    const reflected = target.counters?.shift() ?? 0
    decrement(target, 'counter')
    if (reflected > 0) {
      const noah = triggerWeapon(battle, target, 'noah')
      if (noah) target.shield += 10
      fixedDamage(battle, actor, reflected + (noah ? 5 : 0), '반격', false)
      if (triggerWeapon(battle, target, 'rivea')) {
        changeHealth(battle, target, 11)
        target.shield += 5
      }
    }
  }
  return dealt
}

export function enemyIntent(enemy: Enemy, hpRatio: number) {
  const phase = enemy.phaseTwo && hpRatio <= 0.5 ? 2 : 1
  const pattern = phase === 2 ? enemy.phaseTwo! : enemy.actions
  return { phase, intent: pattern[(phase === enemy.phase ? enemy.turn : 0) % pattern.length] }
}
export function followingIntent(battle: Battle, enemy: Enemy) {
  return enemyIntent({ ...enemy, turn: enemy.turn + 1 }, hpRatio(battle, enemy)).intent
}
function refreshEnemy(battle: Battle, enemy: Enemy) {
  const next = enemyIntent(enemy, hpRatio(battle, enemy))
  if (next.phase !== enemy.phase) enemy.turn = 0
  Object.assign(enemy, next)
}

function checkBattleResult(battle: Battle) {
  if (groupHealth(battle.allies).hp === 0) battle.result = 'defeat'
  else if (groupHealth(battle.enemies).hp === 0) battle.result = 'victory'
  if (battle.result === 'playing') return
  for (const pile of ['hand', 'deck', 'discard', 'spentUltimates'] as const) {
    battle[pile] = battle[pile].filter(id => !id.includes('~') && id !== 'doubt')
  }
  for (const unit of [...battle.allies, ...battle.enemies]) {
    unit.statusEffects = {}
    delete unit.counters
    delete unit.sleepSource
  }
  battle.freeNext = false
  battle.discountedCopies = []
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
  battle.energy = baseEnergy
  battle.freeNext = false
  battle.discountedCopies = []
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
    if (battle.eliseBonusQueued) {
      battle.eliseBonusQueued = false
      battle.energy += 1
      drawInto(battle, 3)
    }
    ianWeapon(battle)
    battle.log.push('아군 턴 ' + battle.turn)
  }
}

export function createBattle(party: HeroId[], enemies: string[], deck: string[], oblivion: number, seed: number,
  weapons: readonly HeroId[] = [], promotions: HeroPromotions = {}, balance?: EnemyBalance): Battle {
  const allies = party.map(id => {
    const unit = makeHero(id)
    const rank = promotions[id] ?? 0
    if (rank) {
      const { attack, defense, maxHp } = promotionStats(id, rank)
      unit.promotion = { attack, defense }
      unit.maxHp += maxHp
    }
    if (weapons.includes(id)) {
      unit.weapon = id
      unit.maxHp += weaponBonus(unit, '생명력')
    }
    unit.currentHp = unit.maxHp
    return unit
  })
  const battle: Battle = { allies, enemies: enemies.map(id => makeEnemy(id, balance)), deck: [],
    hand: [], cardsDrawn: 0, discard: [], spentUltimates: [], energy: 0, turn: 0, enemyTurn: null, oblivion: clampOblivion(oblivion), seed,
    nextCopy: 0, weaponTriggers: {}, eliseBonusQueued: false, discountedCopies: [],
    freeNext: false, used: [], attacks: [], revealed: false, motion: null, result: 'playing', log: [] }
  battle.deck = shuffle(battle, deck.filter(id => {
    const owner = Object.hasOwn(cardById, id) ? cardById[id].ownerId : null
    return !!owner && party.includes(owner)
  }))
  startPlayerTurn(battle)
  return battle
}

export const cardCost = (battle: Battle, card: Card, token = card.id) =>
  battle.freeNext ? 0 : Math.max(0, card.cost - Number(battle.discountedCopies.includes(token)))
export function cardError(battle: Battle, index: number) {
  if (battle.enemyTurn) return '적군 턴에는 카드를 사용할 수 없습니다.'
  const card = battleCard(battle.hand[index])
  if (!Number.isInteger(index) || battle.result !== 'playing' || !card) return '사용 가능한 카드가 없습니다.'
  const actor = battle.allies.find(unit => unit.isAlive && (!card.ownerId || unit.id === card.ownerId))
  if (!actor) return '카드 소유자가 쓰러졌습니다.'
  if (count(actor, 'sleep') || count(actor, 'cancel')) return '카드 소유자가 행동할 수 없습니다.'
  if (card.oncePerTurn && battle.used.includes(card.id)) return '이번 턴에 이미 사용했습니다.'
  if (cardCost(battle, card, battle.hand[index]) > battle.energy) return '행동력이 부족합니다.'
  if (card.handChoice && battle.hand.length < 2) return '다른 손패가 필요합니다.'
  return ''
}

function selectTargets(battle: Battle, actor: Unit, card: Card, selection: CardSelection) {
  const enemy = battle.enemies.find(unit => unit.isAlive && (selection.enemy === undefined || unit.id === selection.enemy))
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
  impactHits: Record<string, number>
  preparation: number
}

function recordImpact(hits: Record<string, number>, target: Unit) {
  hits[target.id] = (hits[target.id] ?? 0) + 1
}

function damageCard(effect: DamageEffect, ctx: Context) {
  const { battle, actor } = ctx
  const targets = ctx.targets(effect.scope)
  const garen = !!effect.pierce && targets.length > 0 && triggerWeapon(battle, actor, 'garen')
  for (const target of targets) {
    let bonus = 0
    const rule = effect.bonus
    if (rule?.when === 'oblivion' && ctx.originalOblivion >= 50) bonus = rule.amount
    if (rule?.when === 'counter') bonus = rule.amount * count(actor, 'counter')
    if (rule?.when === 'mark') bonus = rule.amount * count(target, 'mark')
    if (rule?.when === 'lowTarget' && hpRatio(battle, target) <= 0.3) bonus = rule.amount
    const base = effect.amount + bonus + (garen ? 12 : 0)
    for (let index = 0; index < (effect.hits ?? 1) && target.isAlive; index++) {
      const attackBonus = index === 0 ? weaponBonus(actor, '공격력') + (actor.promotion?.attack ?? 0) : 0
      const amount = base + attackBonus + (index === 0 ? ctx.preparation : 0)
      recordImpact(ctx.impactHits, target)
      ctx.dealt.set(target, (ctx.dealt.get(target) ?? 0) + damage(battle, actor, target, amount, true, effect.pierce))
      battle.attacks.push({ actor: actor.id, target: target.id, amount: base + attackBonus, pierce: effect.pierce })
    }
    if (target.isAlive && effect.lowSelfExtra && hpRatio(battle, actor) <= 0.5) {
      recordImpact(ctx.impactHits, target)
      ctx.dealt.set(target, (ctx.dealt.get(target) ?? 0) + damage(battle, actor, target, effect.lowSelfExtra, true))
      battle.attacks.push({ actor: actor.id, target: target.id, amount: effect.lowSelfExtra })
    }
  }
}

function replay({ battle, dealt, impactHits }: Context) {
  for (const action of battle.attacks) {
    const actor = battle.allies.find(unit => unit.id === action.actor && unit.isAlive)
    const target = battle.enemies.find(unit => unit.id === action.target && unit.isAlive)
    if (actor && target) {
      recordImpact(impactHits, target)
      dealt.set(target, (dealt.get(target) ?? 0) + damage(battle, actor, target, action.amount, true, action.pierce))
    }
  }
}

function applyCardEffect(effect: Effect, ctx: Context) {
  const { battle, actor } = ctx
  switch (effect.type) {
    case 'DAMAGE': damageCard(effect, ctx); break
    case 'BLOCK': {
      const targets = ctx.targets(effect.scope)
      const mia = targets.length > 0 && triggerWeapon(battle, actor, 'mia')
      const amount = effect.amount + weaponBonus(actor, '방어력') + (actor.promotion?.defense ?? 0) + (mia ? 7 : 0)
      for (const unit of targets) unit.shield += amount
      break
    }
    case 'HEAL': {
      const targets = ctx.targets(effect.scope)
      const wounded = targets.length > 0 && hpRatio(battle, targets[0]) < 1
      const sera = wounded && triggerWeapon(battle, actor, 'sera')
      for (const unit of targets) {
        if (sera) unit.shield += 6
        changeHealth(battle, unit, effect.amount)
      }
      if (sera) battle.oblivion = clampOblivion(battle.oblivion - 12)
      break
    }
    case 'DRAW': drawInto(battle, effect.amount); break
    case 'GAIN_ENERGY':
      battle.energy += effect.amount
      if (triggerWeapon(battle, actor, 'sion')) { battle.energy += 1; drawInto(battle, 2) }
      break
    case 'MODIFY_OBLIVION':
      battle.oblivion = clampOblivion(battle.oblivion + effect.amount)
      ianWeapon(battle)
      break
    case 'SELF_COST':
      fixedDamage(battle, actor, effect.amount, 'HP 소모', true)
      if (triggerWeapon(battle, actor, 'vera')) applyStatus(actor, 'prepared', 10)
      break
    case 'APPLY_STATUS':
      for (const unit of ctx.targets(effect.scope)) {
        if ((effect.status === 'sleep' || effect.status === 'cancel') && battle.enemies.some(enemy => enemy.id === unit.id && enemy.phaseTwo)) {
          if (effect.bossWeak) applyStatus(unit, 'weak', effect.bossWeak)
        } else {
          applyStatus(unit, effect.status, effect.amount)
          if (effect.status === 'sleep' && actor.weapon === 'elise') unit.sleepSource = 'elise'
          if (effect.status === 'bleed' && triggerWeapon(battle, actor, 'kain')) {
            applyStatus(unit, 'bleed', 3)
            fixedDamage(battle, unit, 5, '붉은 탄흔', true)
          }
          if (effect.status === 'mark' && triggerWeapon(battle, actor, 'adel')) applyStatus(unit, 'mark', 3)
          if (effect.status === 'vulnerable' && triggerWeapon(battle, actor, 'moira')) {
            applyStatus(unit, 'vulnerable', 2)
            applyStatus(unit, 'weak', 1)
          }
        }
      }
      break
    case 'REMOVE_STATUS': for (const unit of ctx.targets(effect.scope)) removeStatus(unit, effect.status); break
    case 'CLEANSE':
    case 'DISPEL':
      for (const unit of ctx.targets(effect.scope)) {
        const eligible = (Object.keys(unit.statusEffects) as Status[]).filter(status => isHarmfulStatus(status) === (effect.type === 'CLEANSE'))
        eligible.slice(0, effect.count).forEach(status => removeStatus(unit, status))
        if (eligible.length && effect.type === 'CLEANSE' && triggerWeapon(battle, actor, 'edwin')) {
          changeHealth(battle, unit, 10)
          unit.shield += 5
        }
      }
      break
    case 'COUNTER':
      actor.counters = [...(actor.counters ?? []), ...Array<number>(effect.count).fill(effect.amount)]
      applyStatus(actor, 'counter', effect.count)
      break
    case 'DUPLICATE_CARD':
      if (ctx.chosenToken && battle.hand.length < maxHand) {
        const copy = battleCard(ctx.chosenToken)!.id + '~' + ++battle.nextCopy
        battle.hand.push(copy)
        if (triggerWeapon(battle, actor, 'lucia')) {
          battle.discountedCopies.push(copy)
          drawInto(battle, 2)
        }
      }
      break
    case 'DISCARD_CARD': break // The chosen card is discarded atomically before effects begin.
    case 'REVEAL': battle.revealed = true; break
    case 'FREE_NEXT': battle.freeNext = true; break
    case 'REPLAY': replay(ctx); break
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
  battle.energy -= cardCost(battle, card, token)
  battle.freeNext = false
  battle.used.push(card.id)
  battle.motion = { actor: actor.id, animationId: card.animationId, serial: (battle.motion?.serial ?? 0) + 1,
    targets: targets().map(unit => unit.id) }
  battle.log.push(card.name + ' 사용')
  const attacking = card.effects.some(effect => effect.type === 'DAMAGE')
  const preparation = attacking ? count(actor, 'prepared') : 0
  if (preparation) removeStatus(actor, 'prepared')
  const echo = attacking && count(actor, 'echo') > 0
  if (echo) decrement(actor, 'echo')
  const ctx: Context = { battle, actor, targets, chosenToken, dealt: new Map(), impactHits: {}, preparation, originalOblivion: battle.oblivion }
  const effectTargets = new Set<string>()
  for (const effect of card.effects) {
    if (card.slot === 'skill1' || card.slot === 'skill2' || card.slot === 'skill3') {
      switch (effect.type) {
        case 'DAMAGE': case 'BLOCK': case 'HEAL': case 'APPLY_STATUS': case 'REMOVE_STATUS': case 'CLEANSE': case 'DISPEL':
          ctx.targets(effect.scope).forEach(unit => effectTargets.add(unit.id))
          if (effect.scope === 'enemies' || (!effect.scope && card.targetType === 'enemies')) battle.motion.area = true
          break
        case 'REPLAY':
          battle.attacks.filter(action => battle.allies.some(unit => unit.id === action.actor && unit.isAlive) &&
            battle.enemies.some(unit => unit.id === action.target && unit.isAlive)).forEach(action => effectTargets.add(action.target))
          break
      }
    }
    applyCardEffect(effect, ctx)
  }
  if (effectTargets.size) battle.motion.targets = [...effectTargets]
  if (attacking || card.effects.some(effect => effect.type === 'REPLAY')) {
    battle.motion.impactTargets = [...ctx.dealt.keys()].map(unit => unit.id)
  }
  if (echo) {
    const targets = [...ctx.dealt].filter(([target, dealt]) => target.isAlive && dealt > 0)
    const lea = targets.length > 0 && triggerWeapon(battle, actor, 'lea')
    for (const [target, dealt] of targets) fixedDamage(battle, target, Math.round(dealt * 0.4) + (lea ? 6 : 0), '메아리', true)
  }
  if (Object.keys(ctx.impactHits).length) battle.motion.impactHits = ctx.impactHits
  if (card.slot === 'skill3') battle.spentUltimates.push(token)
  else battle.discard.push(token)
  battle.enemies.forEach(enemy => refreshEnemy(battle, enemy))
  checkBattleResult(battle)
  if (battle.motion.impactTargets && card.slot === 'skill3' && card.ownerId && cinematicSequences[card.ownerId]) {
    battle.motion.impactDamage = {
      hp: groupHealth(state.enemies).hp - groupHealth(battle.enemies).hp,
      shield: state.enemies.reduce((total, enemy, index) =>
        total + Math.max(0, enemy.shield - battle.enemies[index].shield), 0),
    }
  }
  return battle
}

export function previewCardDamage(state: Battle, index: number, selection: CardSelection = {}) {
  const card = battleCard(state.hand[index])
  if (!card?.effects.some(effect => effect.type === 'DAMAGE' || effect.type === 'REPLAY')) return null
  const result = playCard(state, index, selection)
  if (result === state) return null
  const hp = groupHealth(state.enemies).hp - groupHealth(result.enemies).hp
  const shields = state.enemies.flatMap((enemy, position) => {
    const after = result.enemies[position]
    const shield = enemy.shield - after.shield
    return shield > 0 ? [{ id: enemy.id, name: enemy.name, shield }] : []
  })
  return { hp, shields }
}

export function beginEnemyTurn(state: Battle) {
  if (state.result !== 'playing' || state.enemyTurn) return state
  const battle = structuredClone(state)
  battle.discard.push(...battle.hand.filter(token => !retainsAtTurnEnd(token)), ...battle.spentUltimates)
  battle.hand = battle.hand.filter(retainsAtTurnEnd)
  battle.spentUltimates = []
  for (const ally of battle.allies) tickDurations(ally)
  battle.enemyTurn = { nextIndex: 0 }
  battle.motion = null
  return battle
}

export function advanceEnemyTurn(state: Battle) {
  if (state.result !== 'playing' || !state.enemyTurn) return state
  const { nextIndex } = state.enemyTurn
  const battle = structuredClone(state)
  const index = battle.enemies.findIndex((enemy, index) => index >= nextIndex && enemy.isAlive)
  const target = battle.allies.find(unit => unit.isAlive)
  if (index === -1 || !target) {
    battle.enemyTurn = null
    checkBattleResult(battle)
    if (battle.result === 'playing') startPlayerTurn(battle)
    return battle
  }
  const enemy = battle.enemies[index]
  const action: NonNullable<NonNullable<Battle['enemyTurn']>['action']> = { actor: enemy.id, type: 'bleed' }
  battle.enemyTurn = { nextIndex: index + 1, action }
  enemy.shield = 0
  tickBleed(battle, enemy)
  if (enemy.isAlive) {
    refreshEnemy(battle, enemy)
    const { type, amount } = enemy.intent
    if (count(enemy, 'sleep') || count(enemy, 'cancel')) {
      const reason = count(enemy, 'cancel') ? 'cancel' : 'sleep'
      if (reason === 'sleep' && enemy.sleepSource === 'elise') {
        const elise = battle.allies.find(unit => unit.weapon === 'elise')
        if (elise && triggerWeapon(battle, elise, 'elise', true)) battle.eliseBonusQueued = true
      }
      decrement(enemy, reason)
      action.type = 'cancel'
      battle.log.push(enemy.name + ' · ' + statusNames[reason] + '로 행동하지 못했다.')
    } else {
      action.type = type
      action.amount = amount
      switch (type) {
        case 'attack':
        case 'ultimate':
          action.target = target.id
          action.amount = damage(battle, enemy, target, amount, false)
          break
        case 'shield': enemy.shield += amount; battle.log.push(enemy.name + ' · 보호막 ' + amount); break
        case 'strength': applyStatus(enemy, 'strength', amount); battle.log.push(enemy.name + ' · 공격 강화 ' + amount); break
        case 'curse': battle.discard.push(...Array<string>(amount).fill('doubt')); battle.log.push(enemy.name + ' · 의심 ' + amount + '장 추가'); break
        case 'weak': applyStatus(target, 'weak', amount); battle.log.push(target.name + ' · 약화 ' + amount + '턴'); break
      }
    }
    tickDurations(enemy)
    enemy.turn++
    refreshEnemy(battle, enemy)
  }
  battle.enemies.forEach(member => refreshEnemy(battle, member))
  checkBattleResult(battle)
  return battle
}

export function endPlayerTurn(state: Battle) {
  let battle = beginEnemyTurn(state)
  while (battle.enemyTurn && battle.result === 'playing') battle = advanceEnemyTurn(battle)
  return battle
}
