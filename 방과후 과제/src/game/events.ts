import type { Flag } from '../data/story'
import type { Progress } from './progress'

export const eventRewards = [
  { id: 'welcome', title: '신규 플레이어 첫 접속', memory: 1600, background: 'lobby_background' },
  { id: 'prologue', title: '프롤로그 완료', memory: 800, flag: 'clearedPrologue', background: 'start_still' },
  { id: 'chapter1', title: '챕터 1 완료', memory: 2400, flag: 'clearedChapterOne', background: 'menu_background' },
  { id: 'chapter2', title: '챕터 2 완료', memory: 1600, flag: 'clearedChapterTwo', background: 'pickup_noah' },
  { id: 'chapter3', title: '챕터 3 완료', memory: 1600, flag: 'clearedChapterThree', background: 'pickup_erika_weapon' },
  { id: 'chapter4', title: '챕터 4 완료', memory: 1600, flag: 'clearedChapterFour', background: 'pickup_erika' },
] as const satisfies readonly { id: string; title: string; memory: number; flag?: Flag; background: string }[]

export type EventReward = (typeof eventRewards)[number]
export type EventId = EventReward['id']

export function eventStatus(progress: Progress, event: EventReward) {
  if (progress.claimedEvents.includes(event.id)) return 'claimed'
  return !('flag' in event) || progress.flags[event.flag] === true ? 'ready' : 'locked'
}

export function claimEvent(progress: Progress, id: EventId): Progress {
  const event = eventRewards.find(reward => reward.id === id)
  if (!event || eventStatus(progress, event) !== 'ready') return progress
  return {
    ...progress,
    claimedEvents: [...progress.claimedEvents, id],
    wallet: { ...progress.wallet, memory: Math.min(progress.wallet.memory + event.memory, Number.MAX_SAFE_INTEGER) },
  }
}

