import { roster, rosterIds } from '../data/roster'
import { chapterFlags } from '../data/story'
import { applyReward, isOwned, playerLevel } from './progress'
import type { Progress, ProgressReward } from './progress'

export const achievementCategories = {
  stage: '스테이지',
  heroes: '영웅 성장·수집',
  equipment: '전용 무기',
  codex: '도감 탐색',
} as const

export type AchievementCategory = keyof typeof achievementCategories

interface Achievement {
  id: string
  category: AchievementCategory
  title: string
  description: string
  reward: ProgressReward
  complete: (progress: Progress) => boolean
}

const collectionCount = (progress: Progress) => rosterIds.filter(id => isOwned(progress, id)).length
const weaponCount = (progress: Progress) => rosterIds.filter(id => (progress.summons.weapons[id] ?? 0) > 0).length
const encounters = (progress: Progress) => rosterIds.filter(id => {
  const flag = roster[id].reveal
  return flag && progress.flags[flag]
}).length

function milestones(category: AchievementCategory, key: string, name: string, thresholds: number[], requirement: (goal: number) => string,
  value: (progress: Progress) => number): Achievement[] {
  return thresholds.map((goal, rank) => ({
    id: key + goal,
    category,
    title: `${name} ${'ⅠⅡⅢⅣⅤ'[rank]}`,
    description: requirement(goal),
    reward: { xp: 200 + 125 * rank, gold: 280 + 140 * rank, memory: 40 + 40 * rank },
    complete: progress => value(progress) >= goal,
  }))
}

export const achievements: readonly Achievement[] = [
  ...chapterFlags.map((flag, index): Achievement => ({
    id: flag,
    category: 'stage',
    title: ['첫 기록', '이름 없는 거리', '새벽판의 증인', '열세 번째 기록자', '광장의 판결', '종이 멈춘 새벽'][index],
    description: index === 0 ? '프롤로그 완료' : `챕터 ${index} 완료`,
    reward: { xp: 700 + 450 * index, gold: 800 + 250 * index, memory: 160 + 80 * index },
    complete: (progress: Progress) => progress.flags[flag] === true,
  })),
  { id: 'fourHeroes', category: 'heroes', title: '함께 여는 문', description: '캐릭터 4명 보유',
    reward: { xp: 700, gold: 850, memory: 160 }, complete: progress => collectionCount(progress) >= 4 },
  { id: 'eightHeroes', category: 'heroes', title: '기록의 동료들', description: '캐릭터 8명 보유',
    reward: { xp: 1300, gold: 1500, memory: 320 }, complete: progress => collectionCount(progress) >= 8 },
  { id: 'allHeroes', category: 'heroes', title: '모든 이름을 기억하다', description: '캐릭터 16명 보유',
    reward: { xp: 2300, gold: 2800, memory: 640 }, complete: progress => collectionCount(progress) === rosterIds.length },
  { id: 'campaignBattles', category: 'stage', title: '기록에 남은 전투', description: '서로 다른 스토리 전투에서 12회 승리',
    reward: { xp: 1600, gold: 1700, memory: 400 }, complete: progress => progress.clearedBattles.length >= 12 },
  ...milestones('stage', 'storyWins', '전장의 발자국', [1, 5, 18, 26], goal => `서로 다른 스토리 전투 ${goal}회 승리`, p => p.clearedBattles.length),
  ...[
    ['motherFight', '종탑의 어머니', '이름을 부르는 어머니'],
    ['pressBoss', '멈춘 인쇄기', '새벽판 인쇄기'],
    ['vaultBoss', '원본 확인 완료', '원본 확인 장치'],
    ['stageBoss', '파기된 위임장', '국장 대행'],
    ['dawnBoss', '멈춰 선 종', '초대 국장 아벨'],
  ].map(([id, title, target]): Achievement => ({
    id: 'boss-' + id, category: 'stage', title, description: `${target} 격파`,
    reward: { xp: 400, gold: 500, memory: 120 },
    complete: p => p.clearedBattles.includes(id),
  })),
  ...milestones('heroes', 'heroesOwned', '도감의 이름들', [2, 6, 12, 14], goal => `캐릭터 ${goal}명 보유`, collectionCount),
  ...milestones('equipment', 'weaponsOwned', '전용 무기 보관소', [1, 3, 6, 10, 16], goal => `서로 다른 전용 무기 ${goal}종 보유`, weaponCount),
  ...milestones('heroes', 'playerLevel', '기록자의 성장', [5, 15, 30, 60], goal => `플레이어 레벨 ${goal} 달성`, playerLevel),
  ...milestones('codex', 'storyEncounters', '새로운 이름', [1, 4, 8, 12], goal => `스토리에서 캐릭터 도감 기록 ${goal}개 공개`, encounters),
  ...milestones('equipment', 'weaponsEquipped', '전투 준비', [1, 2, 3, 4], goal => `서로 다른 캐릭터 ${goal}명에게 전용 무기 장착`, p => p.equippedWeapons.length),
]

export function achievementStatus(progress: Progress, achievement: Achievement): 'ready' | 'locked' | 'claimed' {
  if (progress.claimedAchievements.includes(achievement.id)) return 'claimed'
  return achievement.complete(progress) ? 'ready' : 'locked'
}

export function claimAchievement(progress: Progress, id: string) {
  const achievement = achievements.find(item => item.id === id)
  if (!achievement || achievementStatus(progress, achievement) !== 'ready') return progress
  return applyReward({ ...progress, claimedAchievements: [...progress.claimedAchievements, id] }, achievement.reward)
}
