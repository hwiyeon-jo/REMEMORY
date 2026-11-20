import { expect, it } from 'vitest'
import { cardsByHero, defaultDeck } from '../data/cards'
import { rosterIds } from '../data/roster'
import { story } from '../data/story'
import { advance, defaults, editDeck, editParty, encounterSetup, goTo, isOwned, newProgress, parseSave, playerLevel, saveVersion, textOf } from './progress'
import { validateStory } from './story'

it('스토리와 보상 링크를 모두 검증한다', () => {
  expect(validateStory()).toEqual([])
  expect(validateStory({ wake: { ...story.wake, type: 'narration', text: '', next: 'missing' } })).toContain('노드 누락: missing')
  expect(rosterIds.filter(id => isOwned(newProgress(), id))).toEqual(['ian'])
})

it('분기 선택 및 신뢰 플래그를 유지한다', () => {
  const trust = advance(advance(newProgress()))
  expect(advance(trust, 4)).toBe(trust)
  expect(advance(trust, 0).flags.trustedSera).toBe(true)
  expect(advance(trust, 1).oblivion).toBe(10)
  expect(textOf(advance(trust, 0))).not.toBe(textOf(advance(trust, 1)))
})

it('스토리 영입 시 전용 카드 다섯 종과 일곱 장으로 해금한다', () => {
  const start = newProgress()
  expect(start.deck).toEqual(defaultDeck('ian'))
  expect(start.collection.some(id => id.startsWith('sera_'))).toBe(false)
  const tutorial = story.tutorial
  if (tutorial.type !== 'battle') throw new Error('튜토리얼 전투 누락')
  expect(encounterSetup(start, tutorial)).toEqual({ party: ['ian', 'sera'], deck: [...defaultDeck('ian'), ...defaultDeck('sera')] })
  const first = goTo(start, 'prologueClear')
  const second = goTo(first, 'join')
  const fourth = goTo(second, 'joinLucia')
  expect(first.flags.metLea).toBe(true)
  expect(isOwned(first, 'lea')).toBe(false)
  expect(first.deck).toHaveLength(14)
  expect(second.deck).toHaveLength(21)
  expect(fourth.deck).toHaveLength(28)
  expect(goTo(fourth, 'joinLucia').collection).toEqual(fourth.collection)
  expect(new Set(fourth.collection)).toEqual(new Set(['ian', 'sera', 'kain', 'lucia']
    .flatMap(owner => cardsByHero[owner as 'ian' | 'sera' | 'kain' | 'lucia'].map(card => card.id))))
})

it('미획득·이안 제외를 차단하고 편성 카드만 사용하며 결전은 네 명을 보장한다', () => {
  const start = newProgress()
  expect(editParty(start, 'ian', false)).toBe(start)
  expect(editParty(start, 'lea', true)).toBe(start)
  expect(editDeck(start, 'lea_attack', true)).toBe(start)
  const recruited = goTo(goTo(goTo(start, 'prologueClear'), 'join'), 'joinLucia')
  const shorter = editParty(recruited, 'sera', false)
  const regular = story.eaterFight
  const final = story.motherFight
  if (regular.type !== 'battle' || final.type !== 'battle') throw new Error('전투 누락')
  expect(encounterSetup(shorter, regular)?.deck.some(id => id.startsWith('sera_'))).toBe(false)
  expect(encounterSetup(start, final)).toBeNull()
  expect(encounterSetup(shorter, final)?.deck).toHaveLength(28)
  expect(encounterSetup(shorter, final)?.party).toEqual(['ian', 'sera', 'kain', 'lucia'])
})

it('덱 한도와 필살기 1장을 강제한다', () => {
  const start = newProgress()
  const p = { ...start, collection: [...start.collection, 'ian_skill3', 'ian_attack'] }
  expect(editDeck(p, 'ian_attack', true)).toBe(p)
  const shorter = editDeck(p, 'ian_defense', false)
  expect(editDeck(shorter, 'ian_skill3', true)).toBe(shorter)
  expect(editDeck(shorter, 'ian_attack', true).deck.filter(id => id === 'ian_attack')).toHaveLength(3)
})

it('v1과 v2 진행 및 카드 목록을 v3로 옮기고 신규 저장을 재로딩한다', () => {
  const start = newProgress()
  const wrap = (version: number, progress: unknown) => JSON.stringify({ version, settings: defaults, progress })
  const legacyDeck = ['memory-slash', 'memory-slash', 'broken-self', 'warmth', 'lantern', 'ink', 'revolver']
  const legacy = { ...start, chapter: 1, nodeId: 'motherFight', deck: legacyDeck, collection: [...legacyDeck, 'false-truth'],
    party: ['ian', 'sera', 'kain', 'lucia'], flags: { clearedPrologue: true, recruitedKain: true, recruitedLucia: true },
    history: ['이전 대화'], oblivion: 37 }
  const migrated = parseSave(wrap(2, legacy))
  expect(migrated).toMatchObject({ version: saveVersion, progress: { nodeId: 'motherFight', oblivion: 37, history: ['이전 대화'] } })
  expect(migrated?.progress?.deck).toHaveLength(28)
  expect(migrated?.progress?.collection.filter(id => id === 'ian_skill1')).toHaveLength(2)
  expect(parseSave(JSON.stringify(migrated))).toEqual(migrated)
  const v1 = parseSave(wrap(1, { ...legacy, party: ['ian', 'sera', 'kain'], flags: { recruitedKain: true } }))
  expect(v1?.progress?.party).toEqual(['ian', 'sera', 'kain', 'lucia'])
  expect(v1?.progress?.flags.recruitedLucia).toBe(true)
  expect(parseSave(wrap(saveVersion, start))?.progress).toEqual(start)
  expect(parseSave(wrap(99, start))).toBeNull()
  expect(parseSave(wrap(saveVersion, { ...start, party: ['ian', 'lea'] }))).toBeNull()
  expect(parseSave(wrap(saveVersion, { ...start, collection: [...start.collection, 'ian_attack~1'] }))).toBeNull()
  expect(parseSave('broken')).toBeNull()
})

it('닉네임은 저장되며 기존 세이브도 읽을 수 있다', () => {
  const save = { version: saveVersion, progress: newProgress(), settings: { ...defaults, nickname: '  네메시스  ' } }
  expect(parseSave(JSON.stringify(save))?.settings.nickname).toBe('네메시스')
  expect(parseSave(JSON.stringify({ ...save, settings: defaults }))?.settings.nickname).toBeUndefined()
})

it('프로필과 메인 대표를 복원하고 미획득 대표 슬롯을 비운다', () => {
  const save = { version: saveVersion, progress: newProgress(), settings: {
    ...defaults, profileBio: ' 기록을 찾아서 ', profileAvatar: 'lea', profileHeroes: ['ian', 'lea', 'lucia'], featuredHero: 'ian',
  } }
  const loaded = parseSave(JSON.stringify(save))
  expect(loaded?.settings).toMatchObject({ profileBio: '기록을 찾아서', profileAvatar: 'lea', profileHeroes: ['ian', null, null], featuredHero: 'ian' })
  expect(loaded?.progress?.party).toEqual(['ian'])
  const damaged = { ...save, settings: { ...save.settings, profileAvatar: 'unknown', profileHeroes: ['ian', 'ian', 'unknown'], featuredHero: 'lea' } }
  const repaired = parseSave(JSON.stringify(damaged))
  expect(repaired?.settings.profileAvatar).toBeUndefined()
  expect(repaired?.settings.profileHeroes).toEqual(['ian', null, null])
  expect(repaired?.settings.featuredHero).toBeUndefined()
})

it('플레이어 레벨은 1에서 시작하고 기존 스토리 플래그에 맞춰 올라간다', () => {
  const start = newProgress()
  expect(playerLevel(start)).toBe(1)
  const joined = goTo(goTo(start, 'prologueClear'), 'join')
  expect(playerLevel(joined)).toBe(3)
  const clear = goTo(goTo(joined, 'joinLucia'), 'clear')
  expect(playerLevel(clear)).toBe(5)
})

it('골드와 기억 저장량을 복원하고 기존 세이브에는 0을 사용한다', () => {
  const start = newProgress()
  const raw = (progress: unknown) => JSON.stringify({ version: saveVersion, settings: defaults, progress })
  const { wallet, ...legacy } = start
  expect(parseSave(raw(legacy))?.progress?.wallet).toEqual(wallet)
  expect(parseSave(raw({ ...start, wallet: { gold: 300, memory: 12 } }))?.progress?.wallet).toEqual({ gold: 300, memory: 12 })
  expect(parseSave(raw({ ...start, wallet: { gold: -1, memory: 1.5 } }))?.progress?.wallet).toEqual(wallet)
})
