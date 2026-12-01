import { describe, expect, it } from 'vitest'
import { recruitment } from '../data/roster'
import { claimWelcomeMail, claimEvent, eventRewards, eventStatus } from './events'
import type { EventId } from './events'
import { defaults, editParty, isOwned, newProgress, parseSave, saveVersion } from './progress'
import { parseSummons, summon, summonHistoryLimit } from './summon'
import type { Banner } from './summon'

const noah = { kind: 'character', featured: 'noah' } as const
const erika = { kind: 'character', featured: 'erika' } as const
const weapon = { kind: 'weapon', featured: 'noah' } as const
const wallet = (memory = 30_000) => ({ ...newProgress(), wallet: { gold: 0, memory } })

describe('소환과 천장', () => {
  it('기본 확률 경계에서 SSR, SR, R이 나뉜다', () => {
    for (const [roll, rarity] of [[0.00999, 'SSR'], [0.01, 'SR'], [0.09999, 'SR'], [0.10, 'R']] as const) {
      expect(summon(wallet(), { kind: 'standard' }, 1, () => roll)?.results[0].rarity).toBe(rarity)
    }
  })

  it('부족한 재화는 차감하지 않고 5회는 순서대로 800을 소모한다', () => {
    const poor = wallet(799)
    expect(summon(poor, noah, 5, () => .9)).toBeNull()
    expect(poor.wallet.memory).toBe(799)
    const outcome = summon(wallet(800), noah, 5, () => .9)!
    expect(outcome.results).toHaveLength(5)
    expect(outcome.progress.wallet).toEqual({ gold: 500, memory: 0 })
    expect(outcome.progress.summons.pity.character).toEqual({ sinceSsr: 5, sinceSr: 5, guaranteed: false })
  })

  it('10회, 70회, 140회 보장을 적용하고 같은 계열에 픽업 확정을 이월한다', () => {
    let progress = wallet()
    for (let i = 1; i <= 140; i++) {
      const outcome = summon(progress, i <= 70 ? noah : erika, 1, () => .9)!
      progress = outcome.progress
      const result = outcome.results[0]
      if (i === 70) {
        expect(result.rarity).toBe('SSR')
        if (result.rarity === 'SSR') expect(recruitment[result.owner]).toBe('상시')
        expect(progress.summons.pity.character?.guaranteed).toBe(true)
      } else if (i === 140) {
        expect(result).toMatchObject({ rarity: 'SSR', owner: 'erika' })
        expect(progress.summons.pity.character).toEqual({ sinceSsr: 0, sinceSr: 0, guaranteed: false })
      } else {
        expect(result.rarity).toBe(i % 10 === 0 ? 'SR' : 'R')
      }
    }
  })

  it('무기와 상시 천장을 분리하고 첫 캐릭터는 카드를, 중복 무기는 사본을 준다', () => {
    const first = summon(wallet(), noah, 1, () => 0)!.progress
    const repeated = summon(first, noah, 1, () => 0)!
    expect(repeated.results[0]).toMatchObject({ owner: 'noah', duplicate: true, gold: 1500 })
    expect(first.collection).toHaveLength(newProgress().collection.length + 12)
    expect(repeated.progress.collection).toEqual(first.collection)
    expect(isOwned(first, 'noah')).toBe(true)
    expect(editParty(first, 'noah', true).party).toContain('noah')
    const failPickup = summon(first, weapon, 1, (() => {
      const sequence = [0, .5, 0]
      return () => sequence.shift()!
    })())!.progress
    const standard: Banner = { kind: 'standard' }
    const other = summon(failPickup, standard, 1, () => .9)!.progress
    expect(other.summons.pity.weapon?.guaranteed).toBe(true)
    expect(other.summons.pity.character?.guaranteed).toBe(false)
    const twice = summon(other, weapon, 5, () => 0)!.progress
    expect(twice.summons.weapons.noah).toBe(5)
    expect(twice.summons.pity.standard?.sinceSsr).toBe(1)
  })
})

describe('이벤트 보상과 저장', () => {
  it('첫 접속 이벤트와 별개인 우편 보상을 한 번만 수령하고 저장한다', () => {
    const progress = { ...newProgress(), wallet: { gold: 30, memory: 200 }, claimedEvents: ['welcome'] as EventId[] }
    const old = parseSave(JSON.stringify({ version: saveVersion, progress, settings: { ...defaults, welcomeMemoryGranted: 5000 } }))!
    expect(old.progress?.wallet.memory).toBe(200)
    const received = claimWelcomeMail(old)
    expect(received.progress?.wallet).toEqual({ gold: 30, memory: 5200 })
    expect(received.progress?.claimedEvents).toEqual(['welcome'])
    expect(claimWelcomeMail(received)).toBe(received)
    const reloaded = parseSave(JSON.stringify(received))!
    expect(claimWelcomeMail(reloaded)).toBe(reloaded)
    const fresh = claimWelcomeMail({ version: saveVersion, progress: newProgress(), settings: defaults })
    expect(fresh.progress?.wallet.memory).toBe(5000)
    expect(fresh.progress?.claimedEvents).toEqual([])
  })

  it('최근 뽑기를 개별 저장하고 최신 순으로 최대 100개만 유지한다', () => {
    const time = Date.UTC(2026, 10, 21)
    let progress = wallet()
    for (let batch = 0; batch < 21; batch++) {
      progress = summon(progress, weapon, 5, () => .9, time + batch)!.progress
    }
    const history = progress.summons.history
    expect(history).toHaveLength(summonHistoryLimit)
    expect(history[0]).toMatchObject({ at: time + 20, banner: weapon })
    expect(history.at(-1)?.at).toBe(time + 1)
    expect(parseSummons(progress.summons).history).toEqual(history)
    expect(parseSummons({ ...progress.summons, history: [null, { at: 0 }, history[0]] }).history).toEqual([history[0]])
  })

  it('기존 진행 조건을 따르고 순서대로 지정된 보상을 한 번만 준다', () => {
    let progress = newProgress()
    expect(eventStatus(progress, eventRewards[1])).toBe('locked')
    expect(claimEvent(progress, 'chapter4')).toBe(progress)
    progress = { ...progress, flags: { clearedPrologue: true, clearedChapterOne: true, clearedChapterTwo: true, clearedChapterThree: true, clearedChapterFour: true } }
    expect(eventRewards.map(reward => reward.memory)).toEqual([1600, 800, 2400, 1600, 1600, 1600])
    for (const reward of eventRewards) progress = claimEvent(progress, reward.id)
    expect(progress.wallet.memory).toBe(9600)
    expect(claimEvent(progress, 'welcome')).toBe(progress)
  })

  it('이전 세이브를 기본값으로 읽고 재화, 보유, 천장, 수령 기록을 복원한다', () => {
    const { summons: _summons, claimedEvents: _claims, ...oldProgress } = newProgress()
    expect(parseSave(JSON.stringify({ version: saveVersion, progress: oldProgress, settings: defaults }))?.progress).toEqual(newProgress())
    let progress = claimEvent(newProgress(), 'welcome')
    progress = summon(progress, noah, 1, () => 0)!.progress
    progress = summon(progress, weapon, 1, () => 0)!.progress
    progress = summon(progress, erika, 5, () => .9)!.progress
    progress = editParty(progress, 'noah', true)
    const loaded = parseSave(JSON.stringify({ version: saveVersion, progress, settings: defaults }))?.progress
    expect(loaded).toEqual(progress)
    expect(claimEvent(loaded!, 'welcome')).toBe(loaded)
  })
})

