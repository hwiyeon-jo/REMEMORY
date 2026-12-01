import { afterEach, expect, it, vi } from 'vitest'
import { cards, defaultDeck } from '../data/cards'
import { story } from '../data/story'
import { soundAssets } from '../data/audio'
import { createBattle, playCard } from '../game/battle'
import { goTo, newProgress, setWeaponEquipped } from '../game/progress'
import { battleSounds, cardSoundDelay, musicForRoute, progressSounds, storyLocationSound, skillSoundCue, summonSounds } from './audioEvents'
import { AudioManager, defaultAudioSettings, readAudioSettings } from './audioManager'

class FakeAudio extends EventTarget {
  volume = 1
  loop = false
  play = vi.fn(async () => {})
  pause = vi.fn()
}

const asset = (url: string) => ({ url, gain: 1, cooldown: 100 })
function setup() {
  const clips: Array<{ url: string; audio: FakeAudio }> = []
  const manager = new AudioManager({ ui_click: asset('click'), ui_hover: asset('hover') },
    { title: asset('title'), home: asset('home'), management: asset('home') }, url => {
      const audio = new FakeAudio()
      clips.push({ url, audio })
      return audio as unknown as HTMLAudioElement
    })
  return { manager, clips }
}

afterEach(() => vi.useRealTimers())

it('메뉴 클릭은 준비해 둔 미디어에서 즉시 재생한다', () => {
  const { manager, clips } = setup()
  manager.preloadClick()
  const preloaded = clips[0].audio
  expect(preloaded.play).not.toHaveBeenCalled()
  manager.unlock()
  manager.play('ui_click')
  expect(preloaded.play).toHaveBeenCalledOnce()
  expect(clips[1].audio.play).not.toHaveBeenCalled()
})

it('사용자 입력 이후만 재생하고 짧은 간격의 중복 요청과 누락 파일을 안전하게 무시한다', () => {
  vi.useFakeTimers()
  const { manager, clips } = setup()
  manager.play('ui_click')
  expect(clips).toHaveLength(0)
  manager.unlock()
  manager.play('ui_click')
  manager.play('ui_click')
  manager.play('ui_hover')
  manager.play('heal_cast')
  expect(clips.map(clip => clip.url)).toEqual(['click', 'hover'])
  expect(clips[0].audio.volume).toBeCloseTo(.8 * .6 * .45)
  clips[1].audio.dispatchEvent(new Event('error'))
  vi.advanceTimersByTime(150)
  manager.play('ui_hover')
  expect(clips).toHaveLength(2)
  manager.configure({ ...defaultAudioSettings, muted: true })
  expect(clips[0].audio.volume).toBe(0)
  manager.play('ui_click')
  expect(clips).toHaveLength(2)
})

it('같은 BGM은 유지하고 다른 BGM으로 전환할 때 두 곡을 교차 페이드한다', () => {
  vi.useFakeTimers()
  const { manager, clips } = setup()
  manager.setMusic('title')
  expect(clips).toHaveLength(0)
  manager.unlock()
  expect(clips[0].audio.loop).toBe(true)
  expect(clips[0].audio.volume).toBe(0)
  vi.advanceTimersByTime(900)
  expect(clips[0].audio.volume).toBeCloseTo(.28)
  manager.setMusic('title')
  expect(clips).toHaveLength(1)
  manager.setMusic('home')
  vi.advanceTimersByTime(450)
  expect(clips[0].audio.volume).toBeGreaterThan(0)
  expect(clips[1].audio.volume).toBeGreaterThan(0)
  manager.configure({ ...defaultAudioSettings, bgm: 20 })
  vi.advanceTimersByTime(450)
  expect(clips[0].audio.pause).toHaveBeenCalledOnce()
  expect(clips[1].audio.volume).toBeCloseTo(.16)
  manager.setMusic('management')
  expect(clips).toHaveLength(2)
  manager.setMusic('ending')
  vi.advanceTimersByTime(900)
  expect(clips[1].audio.pause).toHaveBeenCalledOnce()
})

it('브라우저가 자동재생을 거절하면 다음 입력에서 BGM을 다시 시도한다', async () => {
  vi.useFakeTimers()
  const blocked = new FakeAudio()
  blocked.play.mockRejectedValueOnce(new DOMException('gesture required', 'NotAllowedError'))
  const allowed = new FakeAudio()
  const create = vi.fn().mockReturnValueOnce(blocked).mockReturnValueOnce(allowed)
  const manager = new AudioManager({}, { title: asset('title') }, create)
  manager.setMusic('title')
  manager.unlock()
  await Promise.resolve()
  manager.unlock()
  expect(create).toHaveBeenCalledTimes(2)
  expect(allowed.play).toHaveBeenCalledOnce()
})

it('저장된 음량과 음소거를 불러오고 손상된 설정은 기본값으로 복원한다', () => {
  expect(readAudioSettings({ getItem: () => 'broken' })).toEqual(defaultAudioSettings)
  expect(readAudioSettings({ getItem: () => '{"master":40,"bgm":20,"sfx":150,"muted":true}' }))
    .toEqual({ master: 40, bgm: 20, sfx: 100, muted: true })
})

it('소환 등급과 픽업을 구분하고 즉시 공개 시 카드 뒤집기를 제외한다', () => {
  const r = { rarity: 'R', gold: 100 } as const
  const sr = { rarity: 'SR', gold: 500 } as const
  const ssr = { rarity: 'SSR', kind: 'character', owner: 'noah', duplicate: true, gold: 1500 } as const
  expect(summonSounds([r])).toEqual(['gacha_card_flip', 'gacha_r'])
  expect(summonSounds([sr])).toEqual(['gacha_card_flip', 'gacha_sr'])
  expect(summonSounds([ssr], 'noah')).toEqual(['gacha_card_flip', 'gacha_ssr', 'gacha_pickup', 'gacha_duplicate'])
  expect(summonSounds([r, sr, ssr], 'noah', false)).toEqual(['gacha_ssr', 'gacha_pickup', 'gacha_duplicate'])
})

it('실제 장착과 영입, 카드 발동, 전투 음악을 상태 변화로 감지한다', () => {
  const initial = newProgress()
  expect(progressSounds(initial, setWeaponEquipped(initial, 'sera', true))).toEqual([])
  const equipped = setWeaponEquipped(initial, 'ian', true)
  expect(progressSounds(initial, equipped)).toEqual(['equipment_equip'])
  expect(progressSounds(equipped, initial)).toEqual(['equipment_unequip'])
  expect(progressSounds(initial, goTo(initial, 'prologueClear'))).toContain('weapon_obtain')
  const battle = { ...createBattle(['ian'], ['failure'], defaultDeck('ian'), 0, 1), hand: ['ian_skill3'] }
  expect(battleSounds(null, battle)).toEqual(['turn_start', ...Array(5).fill('card_draw')])
  expect(battleSounds(battle, playCard(battle, 0))).toEqual(['card_draw', 'ultimate_cast', 'oblivion_rise'])
  const drawCard = { ...battle, hand: ['ian_skill2'] }
  expect(battleSounds(drawCard, playCard(drawCard, 0))).toEqual(['card_draw', 'card_draw', 'card_draw', 'oblivion_rise'])
  expect(battleSounds(battle, playCard(battle, 8))).toEqual([])
  const support = { ...createBattle(['sera'], ['failure'], [], 0, 1), hand: ['sera_skill1'] }
  expect(battleSounds(support, playCard(support, 0))).toEqual(['card_draw', 'heal_cast'])
  const utility = { ...createBattle(['lucia'], ['failure'], [], 0, 1), hand: ['lucia_skill1'] }
  expect(battleSounds(utility, playCard(utility, 0))).toEqual(['card_draw', 'card_play'])
  expect(cardSoundDelay('ian_skill1', 'attack_hit', false)).toBeGreaterThan(cardSoundDelay('ian_skill1', 'card_play', false))
  expect(cardSoundDelay('ian_skill1', 'attack_hit', true)).toBe(0)
  expect(musicForRoute('/characters')).toBe(musicForRoute('/weapons'))
  expect(musicForRoute('/play', story.tutorial, battle)).toBe('boss')
  expect(musicForRoute('/play', story.ending)).toBe('ending')
})

it('스토리 장소별 BGM과 환경음을 선택하며 전투 노드에 장면음을 겹치지 않는다', () => {
  expect(musicForRoute('/play', story.wake)).toBe('story')
  expect(musicForRoute('/play', story.lea)).toBe('story_fog')
  expect(musicForRoute('/play', story.dawnThreshold)).toBe('story_dawn')
  expect(storyLocationSound(story.wake)).toBe('story_door')
  expect(storyLocationSound(story.dawnThreshold)).toBe('story_bell')
  expect(storyLocationSound(story.tutorial)).toBeUndefined()
  expect(storyLocationSound(story.ending)).toBeUndefined()
})

it('16명 모든 카드에 고유한 음원과 적절한 재생 시점을 지정한다', () => {
  const cues = cards.map(card => skillSoundCue(card.id, false))
  expect(cues).toHaveLength(80)
  expect(new Set(cues.map(cue => cue?.id)).size).toBe(80)
  expect(cues.every(cue => cue && cue.delay > 0 && soundAssets[cue.id])).toBe(true)
  expect(skillSoundCue('ian_attack', false)?.delay).toBe(cardSoundDelay('ian_attack', 'attack_hit', false))
  expect(skillSoundCue('ian_defense', false)?.delay).toBe(cardSoundDelay('ian_defense', 'shield_cast', false))
  expect(skillSoundCue('ian_skill1', false)?.delay).toBe(cardSoundDelay('ian_skill1', 'attack_hit', false))
  expect(skillSoundCue('sera_skill1', false)?.delay).toBe(cardSoundDelay('sera_skill1', 'heal_cast', false))
  expect(skillSoundCue('mia_skill3', true)).toEqual({ id: 'skill_mia_skill3', delay: 0 })
})
