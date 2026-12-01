import { describe, expect, it } from 'vitest'
import { illustratedHeroPoses, illustratedOutfitPoses } from './ultimateDirection'
import { bossIllustratedTimeline, illustratedBossIds } from './bossUltimates'
import { assets } from './assets'
import { inBetweenShots, withActionInBetweens } from './actionInBetweens'

describe('illustrated ultimate action timelines', () => {
  const timelines: Record<string, ReturnType<typeof withActionInBetweens>> = {
    ...Object.fromEntries(Object.entries(illustratedHeroPoses)),
    ...Object.fromEntries(Object.entries(illustratedOutfitPoses).map(([id, poses]) => ['skin_' + id, poses])),
    ...Object.fromEntries(illustratedBossIds.map(id => [id, bossIllustratedTimeline(id)])),
  }

  it.each(Object.entries(timelines))('%s uses distinct registered frames in ascending order', (id, poses) => {
    expect(poses).toHaveLength(8)
    expect(poses[0].at).toBe(0)
    expect(new Set(poses.map(pose => pose.asset)).size).toBe(poses.length)
    for (const [index, pose] of poses.entries()) {
      expect(assets[pose.asset]).toBeDefined()
      if (index > 0) expect(pose.at).toBeGreaterThan(poses[index - 1].at)
      if (index % 2 === 1) {
        expect(pose.asset).toBe('action_between_' + id + '_' + inBetweenShots[(index - 1) / 2])
        expect(pose.fallback).toBe(poses[index - 1].asset)
      }
    }
  })
})
