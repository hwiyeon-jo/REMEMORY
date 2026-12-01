import type { Action, Enemy, HeroId, Unit } from '../game/types'

import { roster } from './roster'
import { bossUltimates } from './bossUltimates'
import enemyArt from './enemy-art.json'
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
const originalOpponents: Record<string, Opponent> = {
  failure: { element: 'ECHO', name: '제13호 실패작', maxHp: 48, actions: [attack(8), shield(7), { type: 'strength', amount: 3 }],
    phaseTwo: [attack(12), { type: 'strength', amount: 2 }, attack(10)] },
  resident: { element: 'DISTORTION', name: '얼굴 없는 주민', maxHp: 30, actions: [attack(7)] },
  patient: { element: 'REVERIE', name: '흐느끼는 환자', maxHp: 24, actions: [attack(9)] },
  eater: { element: 'JUDGMENT', name: '기억의 포식자', maxHp: 50, actions: [attack(11)] },
  mother: { element: 'DISTORTION', name: '이름을 부르는 어머니', maxHp: 112, actions: [attack(12), { type: 'curse', amount: 1 }, attack(11)],
    phaseTwo: [attack(17), { type: 'curse', amount: 2 }, attack(15)] },
  bailiff: { element: 'JUDGMENT', name: '봉쇄 집행병', maxHp: 44, actions: [attack(12), attack(9)] },
  presskeeper: { element: 'DISTORTION', name: '새벽판 인쇄기', maxHp: 103, actions: [attack(13), { type: 'curse', amount: 1 }, shield(8)],
    phaseTwo: [attack(16), { type: 'weak', amount: 1 }, attack(15)] },
  echoReplica: { element: 'ECHO', name: '불완전한 이안', maxHp: 47, actions: [attack(11), attack(9)] },
  originalGuard: { element: 'REVERIE', name: '원본 확인 장치', maxHp: 119, actions: [shield(12), attack(14), { type: 'weak', amount: 2 }],
    phaseTwo: [attack(16), shield(9), attack(19)] },
  maskedDeputy: { element: 'DISTORTION', name: '가면 쓴 대리인', maxHp: 56, actions: [attack(12)] },
  regent: { element: 'JUDGMENT', name: '국장 대행', maxHp: 130, actions: [attack(14), shield(12), attack(15)],
    phaseTwo: [{ type: 'strength', amount: 2 }, attack(20), shield(9)] },
  clockWarden: { element: 'REVERIE', name: '분침의 수문장', maxHp: 64, actions: [attack(15)] },
  abel: { element: 'ECHO', name: 'RE:MEMORY 핵심체', maxHp: 153, actions: [attack(16), { type: 'curse', amount: 2 }, shield(10)],
    phaseTwo: [attack(21), { type: 'weak', amount: 2 }, attack(17)] },
}

// Use the existing encounter profiles for each monster's role.
const stageReplacements = {
  watchdog: 'resident',
  nurseDoll: 'resident',
  pulseShadow: 'patient',
  lanternWraith: 'resident',
  archiveSentinel: 'maskedDeputy',
  extractor: 'clockWarden',
  choir: 'maskedDeputy',
  mercy: 'failure',
  screamCollector: 'mother',
  abyssKeeper: 'presskeeper',
  remains: 'originalGuard',
  apostle: 'regent',
} as const

export const opponents: Record<string, Opponent> = {
  ...originalOpponents,
  chainBeast: { ...originalOpponents.bailiff, name: '봉인 사슬수' },
  ...Object.fromEntries(Object.entries(stageReplacements).map(([id, original]) => [
    id, { ...originalOpponents[original], name: enemyArt.catalog[id as keyof typeof stageReplacements].name },
  ])),
}

export function makeHero(id: HeroId): Unit {
  const { name, maxHp, portraitAssetId, element } = heroes[id]
  return { id, name, maxHp, portraitAssetId, element, currentHp: maxHp, shield: 0, statusEffects: {}, isAlive: true }
}

export interface EnemyBalance {
  hpScale: number
  attackScale: number
  minHp?: number
  minAttack?: number
  hpMultiplier?: number
}

export function makeEnemy(id: string, balance: EnemyBalance = { hpScale: 1, attackScale: 1 }): Enemy {
  const profile = opponents[id]
  const weakestAttack = Math.min(...[...profile.actions, ...(profile.phaseTwo ?? [])]
    .filter(action => action.type === 'attack').map(action => action.amount))
  const baseAttack = Math.max(Math.round(weakestAttack * balance.attackScale), balance.minAttack ?? 0)
  const tune = (actions: Action[]) => {
    return actions.map(action => {
      if (action.type === 'attack') {
        return { ...action, amount: baseAttack + Math.round((action.amount - weakestAttack) * balance.attackScale) }
      }
      if (action.type === 'shield') return { ...action, amount: Math.round(action.amount * balance.hpScale) }
      return action
    })
  }
  const phaseTwo = profile.phaseTwo && tune(profile.phaseTwo)
  if (phaseTwo && bossUltimates[id]) {
    const index = phaseTwo.map(action => action.type).lastIndexOf('attack')
    if (index >= 0) {
      const { amount } = phaseTwo[index]
      phaseTwo.splice(index, 1)
      phaseTwo.unshift({ type: 'ultimate', amount: Math.ceil(amount * 1.1) })
    }
  }
  const enemy = {
    ...profile,
    maxHp: (balance.hpMultiplier ?? 1) * Math.max(Math.round(profile.maxHp * balance.hpScale), balance.minHp ?? 0),
    actions: tune(profile.actions),
    phaseTwo,
  }
  const assetId = 'enemy_' + id
  return { id, ...enemy, currentHp: enemy.maxHp, shield: 0, statusEffects: {}, isAlive: true,
    portraitAssetId: assetId, assetId, phase: 1, turn: 0, intent: enemy.actions[0] }
}
