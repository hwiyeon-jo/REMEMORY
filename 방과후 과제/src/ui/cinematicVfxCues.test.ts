import { assets } from '../data/assets'
import { describe, expect, it } from 'vitest'
import { cinematicMotifAsset, cinematicVfxCues, cinematicVfxProfile } from './cinematicVfxCues'
import { cinematicSequences, illustratedHeroPoses, illustratedOutfitPoses } from '../data/ultimateDirection'
import { bossIllustratedTimeline, illustratedBossIds } from '../data/bossUltimates'
import type { RosterId } from '../data/roster'

describe('cinematic effect cues', () => {
  it('keeps distinct pose cues, merges an adjacent impact, and excludes the end', () => {
    const poses = [0, 800, 800, 1740, 3100, 4000].map(at => ({ at }))
    expect(cinematicVfxCues(poses, 4000, 1800)).toEqual([
      { at: 0, impact: false }, { at: 800, impact: false },
      { at: 1800, impact: true }, { at: 3100, impact: false },
    ])
  })

  it('schedules a buildup, release and retreat for every hero and outfit', () => {
    for (const timelines of [illustratedHeroPoses, illustratedOutfitPoses]) {
      for (const [id, poses] of Object.entries(timelines)) {
        const sequence = cinematicSequences[id as RosterId]!
        const cues = cinematicVfxCues(poses, sequence.duration, sequence.impact)
        expect(cues.length).toBeGreaterThanOrEqual(7)
        expect(cues.filter(cue => cue.impact)).toEqual([{ at: sequence.impact, impact: true }])
        expect(cues.some(cue => cue.at < sequence.impact)).toBe(true)
        expect(cues.some(cue => cue.at > sequence.impact)).toBe(true)
        expect(cinematicVfxProfile(id).points.length).toBe(8)
        if (id !== 'ian') expect(assets[cinematicMotifAsset(id)]).toBe('battle/cinematic-motifs/' + id + '.webp')
      }
    }
  })

  it('keeps boss buildup and after-effects on the boss pose clock', () => {
    for (const id of illustratedBossIds) {
      const poses = bossIllustratedTimeline(id).map(({ at }) => ({ at: at * 3 }))
      const cues = cinematicVfxCues(poses, 3000, 1890)
      expect(cues.length).toBeGreaterThanOrEqual(7)
      expect(cues.filter(cue => cue.impact)).toEqual([{ at: 1890, impact: true }])
      expect(cues.at(-1)?.at).toBeGreaterThan(1890)
      expect(assets[cinematicMotifAsset(id)]).toBe('battle/cinematic-motifs/' + id + '.webp')
    }
  })
})
