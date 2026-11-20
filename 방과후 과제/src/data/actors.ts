import type { Action, Enemy, HeroId, Unit } from '../game/types'

import { roster } from './roster'
import type { Element } from '../game/elements'

export const heroes = roster

const attack = (amount: number): Action => ({ type: 'attack', amount })
const shield = (amount: number): Action => ({ type: 'shield', amount })
interface Opponent {
  element: Element
  name: string
  maxHp: number
  actions: Action[]
  phaseTwo?: Action[]
}
export const opponents: Record<string, Opponent> = {
  failure: { element: 'ECHO', name: '제13호 실패작', maxHp: 48, actions: [attack(8), shield(7), { type: 'strength', amount: 3 }],
    phaseTwo: [attack(12), { type: 'strength', amount: 2 }, attack(10)] },
  resident: { element: 'DISTORTION', name: '얼굴 없는 주민', maxHp: 30, actions: [attack(7), shield(5)] },
  patient: { element: 'REVERIE', name: '흐느끼는 환자', maxHp: 24, actions: [{ type: 'weak', amount: 2 }, attack(9)] },
  eater: { element: 'JUDGMENT', name: '기억의 포식자', maxHp: 50, actions: [attack(11), { type: 'strength', amount: 2 }, shield(7)] },
  mother: { element: 'DISTORTION', name: '이름을 부르는 어머니', maxHp: 112, actions: [attack(12), { type: 'curse', amount: 1 }, attack(11)],
    phaseTwo: [attack(17), { type: 'curse', amount: 2 }, attack(15)] },
}

export function makeHero(id: HeroId): Unit {
  const { name, maxHp, portraitAssetId, element } = heroes[id]
  return { id, name, maxHp, portraitAssetId, element, currentHp: maxHp, shield: 0, statusEffects: {}, isAlive: true }
}

export function makeEnemy(id: string): Enemy {
  const enemy = opponents[id]
  const assetId = 'enemy_' + id
  return { id, ...enemy, currentHp: enemy.maxHp, shield: 0, statusEffects: {}, isAlive: true,
    portraitAssetId: assetId, assetId, phase: 1, turn: 0, intent: enemy.actions[0] }
}
