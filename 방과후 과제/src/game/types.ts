import type { RosterId } from '../data/roster'
import type { Element } from './elements'

export type HeroId = RosterId
export type Status = 'bleed' | 'weak' | 'strength' | 'vulnerable' | 'sleep' | 'cancel' | 'mark' | 'echo' | 'counter' | 'illusion' | 'ward' | 'prepared'
export type Target = 'enemy' | 'ally' | 'self' | 'none' | 'enemies' | 'allies' | 'ally-enemy'
export type Scope = 'self' | 'allies' | 'enemies' | 'ally' | 'enemy'
export type Slot = 'attack' | 'defense' | 'skill1' | 'skill2' | 'skill3'
export type DamageEffect = { type: 'DAMAGE'; amount: number; scope?: Scope; hits?: number; pierce?: boolean;
  bonus?: { when: 'oblivion' | 'counter' | 'mark' | 'lowTarget'; amount: number }; lowSelfExtra?: number }
export type Effect =
  | DamageEffect
  | { type: 'BLOCK' | 'HEAL'; amount: number; scope?: Scope }
  | { type: 'DRAW' | 'GAIN_ENERGY' | 'MODIFY_OBLIVION' | 'SELF_COST'; amount: number }
  | { type: 'APPLY_STATUS'; status: Status; amount: number; scope?: Scope; bossWeak?: number }
  | { type: 'REMOVE_STATUS'; status: Status; scope?: Scope }
  | { type: 'CLEANSE' | 'DISPEL'; count: number; scope?: Scope }
  | { type: 'COUNTER'; amount: number; count: number }
  | { type: 'DUPLICATE_CARD' | 'DISCARD_CARD' | 'REVEAL' | 'FREE_NEXT' | 'REPLAY' }

export interface Card {
  id: string
  name: string
  description: string
  ownerId: HeroId | null
  slot: Slot | 'curse'
  element: Element | null
  cost: number
  targetType: Target
  effects: Effect[]
  assetId: string
  animationId: string
  handChoice?: 'duplicate' | 'discard'
  oncePerTurn?: boolean
}
export interface CardSelection { enemy?: string; ally?: string; hand?: number }
export type Action = { type: 'attack' | 'shield' | 'strength' | 'curse' | 'weak'; amount: number }

export interface Unit {
  id: string
  name: string
  maxHp: number
  currentHp: number
  shield: number
  statusEffects: Partial<Record<Status, number>>
  counters?: number[]
  portraitAssetId: string
  element: Element
  isAlive: boolean
}
export interface Enemy extends Unit {
  actions: Action[]
  phaseTwo?: Action[]
  phase: number
  turn: number
  intent: Action
  assetId: string
}
export interface RecordedAttack {
  actor: string
  target: string
  amount: number
  pierce?: boolean
}
export interface Battle {
  allies: Unit[]
  enemies: Enemy[]
  deck: string[]
  hand: string[]
  discard: string[]
  spentUltimates: string[]
  energy: number
  turn: number
  oblivion: number
  seed: number
  nextCopy: number
  freeNext: boolean
  used: string[]
  attacks: RecordedAttack[]
  revealed: boolean
  motion: { actor: string; animationId: string; serial: number } | null
  result: 'playing' | 'victory' | 'defeat'
  log: string[]
}
