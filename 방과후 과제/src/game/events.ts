import type { Flag } from '../data/story'
import type { Progress, Save } from './progress'

export const eventRewards = [
  { id: 'welcome', title: '신규 플레이어 첫 접속', memory: 1600, background: 'event_welcome' },
  { id: 'prologue', title: '프롤로그 완료', memory: 800, flag: 'clearedPrologue', background: 'event_prologue' },
  { id: 'chapter1', title: '챕터 1 완료', memory: 2400, flag: 'clearedChapterOne', background: 'event_chapter1' },
  { id: 'chapter2', title: '챕터 2 완료', memory: 1600, flag: 'clearedChapterTwo', background: 'event_chapter2' },
  { id: 'chapter3', title: '챕터 3 완료', memory: 1600, flag: 'clearedChapterThree', background: 'event_chapter3' },
  { id: 'chapter4', title: '챕터 4 완료', memory: 1600, flag: 'clearedChapterFour', background: 'event_chapter4' },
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

export const welcomeMailMemory = 5000

export function claimWelcomeMail(save: Save): Save {
  const { progress, settings } = save
  if (!progress || settings.welcomeMailClaimed) return save
  return {
    ...save,
    settings: { ...settings, welcomeMailClaimed: true },
    progress: {
      ...progress,
      wallet: { ...progress.wallet, memory: Math.min(progress.wallet.memory + welcomeMailMemory, Number.MAX_SAFE_INTEGER) },
    },
  }
}

