import illustratedActions from './illustratedActions.json'
import { withActionInBetweens } from './actionInBetweens'

export const illustratedBossIds: readonly string[] = ['mercy', ...illustratedActions.bosses]

export interface BossUltimate {
  name: string
  color: string
  motif: 'lockdown' | 'echo' | 'seal' | 'fracture' | 'revelation' | 'erasure'
  durationMs: number
  actionMs: number
  camera: { x: string; y: string; zoom: number }
}

export const bossUltimates: Readonly<Partial<Record<string, BossUltimate>>> = {
  mercy: { name: '최종 격리 명령', color: '131 211 205', motif: 'lockdown', durationMs: 2900, actionMs: 3050, camera: { x: '2%', y: '-1%', zoom: 1.09 } },
  screamCollector: { name: '이름 없는 만곡', color: '215 83 115', motif: 'echo', durationMs: 3200, actionMs: 3450, camera: { x: '-3%', y: '0%', zoom: 1.1 } },
  abyssKeeper: { name: '심연의 봉서', color: '147 107 219', motif: 'seal', durationMs: 3200, actionMs: 3250, camera: { x: '-1%', y: '2%', zoom: 1.12 } },
  remains: { name: '열세 번째 폭주', color: '236 117 85', motif: 'fracture', durationMs: 3000, actionMs: 3120, camera: { x: '3%', y: '1%', zoom: 1.14 } },
  apostle: { name: '거짓 낙원의 계시', color: '242 190 108', motif: 'revelation', durationMs: 3400, actionMs: 3400, camera: { x: '0%', y: '-2%', zoom: 1.12 } },
  abel: { name: '마지막 기억의 삭제', color: '203 216 246', motif: 'erasure', durationMs: 3500, actionMs: 3550, camera: { x: '-2%', y: '2%', zoom: 1.1 } },
}

export const bossActionPoses = ['ready', 'charge', 'strike', 'recover'] as const

export function bossIllustratedTimeline(id: string) {
  const fractions = [0, .18, .51, .73]
  return withActionInBetweens(id, bossActionPoses.map((pose, index) => ({
    at: fractions[index] * 1000,
    asset: id + '_action_' + pose,
    fallback: 'boss_action_' + id + '_' + pose,
  })), 1000)
}
