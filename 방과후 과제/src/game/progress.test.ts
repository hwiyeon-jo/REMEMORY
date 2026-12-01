import { expect, it } from 'vitest'
import enemyArt from '../data/enemy-art.json'
import { makeEnemy } from '../data/actors'
import { cardsByHero, defaultDeck } from '../data/cards'
import { promotionStats, promotionSteps, rosterIds } from '../data/roster'
import { story } from '../data/story'
import { adminProgress, advance, applyReward, chapterReward, defaults, editDeck, editParty, encounterSetup, finishStoryBattle, formationOf, goTo, isOwned, newProgress, parseSave, playerLevel, promoteHero, saveVersion, setFormation, setWeaponEquipped, skipStory, textOf } from './progress'
import { achievements, achievementStatus, claimAchievement } from './achievements'
import { validateStory } from './story'

it('영입한 캐릭터만 골드로 최대 50레벨까지 승급하고 진행을 저장한다', () => {
  const fresh = newProgress()
  expect(promoteHero(fresh, 'ian')).toBe(fresh)
  const total = promotionSteps.reduce((sum, step) => sum + step.gold, 0)
  let progress = { ...fresh, wallet: { gold: total, memory: 40 } }
  expect(promoteHero(progress, 'noah')).toBe(progress)
  let spent = 0
  for (const step of promotionSteps) {
    progress = promoteHero(progress, 'ian')
    spent += step.gold
    expect(promotionStats('ian', progress.promotions.ian!).level).toBe(step.level)
    expect(progress.wallet).toEqual({ gold: total - spent, memory: 40 })
  }
  expect(promoteHero(progress, 'ian', true)).toBe(progress)
  expect(promotionStats('ian', 1)).toEqual({ level: 10, attack: 6, defense: 5, maxHp: 26 })
  expect(promotionStats('ian', progress.promotions.ian!)).toEqual({ level: 50, attack: 79, defense: 66, maxHp: 343 })
  const load = (data: unknown) => parseSave(JSON.stringify({ version: saveVersion, settings: defaults, progress: data }))?.progress
  expect(load({ ...progress, promotions: { ...progress.promotions, noah: 3 } })?.promotions).toEqual({ ian: 5 })
  expect(load({ ...fresh, promotions: undefined })?.promotions).toEqual({})
})

it('기본 영웅의 무기는 영입 시 한 번 지급하고 기존 세이브의 보유 수량을 보존한다', () => {
  const start = newProgress()
  expect(start.summons.weapons).toEqual({ ian: 1 })
  const prologue = goTo(start, 'prologueClear')
  expect(prologue.summons.weapons).toEqual({ ian: 1, sera: 1 })
  const kain = goTo(prologue, 'join')
  expect(kain.summons.weapons).toEqual({ ian: 1, sera: 1, kain: 1 })
  const lucia = goTo(kain, 'joinLucia')
  expect(lucia.summons.weapons).toEqual({ ian: 1, sera: 1, kain: 1, lucia: 1 })
  expect(goTo(lucia, 'joinLucia').summons.weapons).toEqual(lucia.summons.weapons)
  const progress = { ...lucia, summons: { ...lucia.summons, weapons: { kain: 3, noah: 1 } } }
  const loaded = parseSave(JSON.stringify({ version: saveVersion, settings: defaults, progress }))?.progress
  expect(loaded?.summons.weapons).toEqual({ ian: 1, sera: 1, kain: 3, lucia: 1, noah: 1 })
  expect(loaded && setWeaponEquipped(loaded, 'lucia', true).equippedWeapons).toContain('lucia')
})

it('주요 스토리 대사와 분기 대사는 일곱 문장 이상이다', () => {
  const shortScenes = Object.entries(story).filter(([, node]) => node.type === 'dialogue' &&
    [node.text, node.alternate?.text].some(text => text && (text.match(/[.!?](?=[”"]?(?:\s|$))/g)?.length ?? 0) < 7))
  expect(shortScenes.map(([id]) => id)).toEqual([])
})

it('보유 캐릭터의 의상 설정만 다시 불러온다', () => {
  const load = (progress: ReturnType<typeof newProgress>) => parseSave(JSON.stringify({
    version: saveVersion, progress, settings: { ...defaults, activeOutfits: ['noah', 'ian', 'vera', 'ian'] },
  }))?.settings.activeOutfits
  expect(load(newProgress())).toEqual(['ian'])
  expect(load(adminProgress())).toEqual(['ian', 'noah', 'vera'])
})

it('업적 목표 40종은 고유 ID를 쓰며 보스 및 장착 업적은 조건을 따로 확인한다', () => {
  expect(achievements).toHaveLength(40)
  expect(new Set(achievements.map(item => item.id)).size).toBe(40)
  const start = adminProgress()
  expect(claimAchievement(start, 'boss-dawnBoss')).toBe(start)
  const boss = { ...start, clearedBattles: ['dawnBoss'] }
  expect(claimAchievement(boss, 'boss-dawnBoss').claimedAchievements).toContain('boss-dawnBoss')
  expect(claimAchievement(boss, 'weaponsEquipped1')).toBe(boss)
  const equipped = setWeaponEquipped(boss, 'ian', true)
  expect(claimAchievement(equipped, 'weaponsEquipped1').claimedAchievements).toContain('weaponsEquipped1')
})

it('관리자 기록의 전 캐릭터, 전용 무기와 완료 플래그가 저장 후에도 유지된다', () => {
  const progress = adminProgress()
  const restored = parseSave(JSON.stringify({ version: saveVersion, settings: defaults, progress }))?.progress
  expect(restored).toBeDefined()
  expect(restored?.nodeId).toBe('ending')
  expect(restored?.flags.clearedChapterFive).toBe(true)
  expect(restored?.wallet).toEqual(progress.wallet)
  expect(rosterIds.every(id => isOwned(restored!, id) && restored?.summons.weapons[id] === 1)).toBe(true)
})

it('스토리와 보상 링크를 모두 검증한다', () => {
  expect(validateStory()).toEqual([])
  expect(validateStory({ wake: { ...story.wake, type: 'narration', text: '', next: 'missing' } })).toContain('노드 누락: missing')
  expect(rosterIds.filter(id => isOwned(newProgress(), id))).toEqual(['ian'])
})

it('모든 몬스터 원화가 스토리 전투에 배치된다', () => {
  const encounterIds = new Set(Object.values(story).flatMap(node => node.type === 'battle' ? node.enemies : []))
  const ids = [...encounterIds].map(id => enemyArt.opponents[id as keyof typeof enemyArt.opponents])
  expect(new Set(ids.filter(Boolean))).toEqual(new Set(Object.keys(enemyArt.catalog)))
  expect([...encounterIds].filter(id => !(id in enemyArt.opponents))).toEqual([])
  for (const id of encounterIds) expect(makeEnemy(id).portraitAssetId).toBe('enemy_' + id)
})

it('분기 선택 및 신뢰 플래그를 유지한다', () => {
  const trust = advance(advance(newProgress()))
  expect(advance(trust, 4)).toBe(trust)
  expect(advance(trust, 0).flags.trustedSera).toBe(true)
  expect(advance(trust, 1).oblivion).toBe(10)
  expect(textOf(advance(trust, 0))).not.toBe(textOf(advance(trust, 1)))
})

it('스토리 스킵이 선택지와 전투에서 멈추고 대화 기록을 남긴다', () => {
  const choice = skipStory(newProgress())
  expect(choice.nodeId).toBe('trust')
  expect(choice.history).toHaveLength(2)
  expect(skipStory(choice)).toBe(choice)
  const battle = skipStory(advance(choice, 1))
  expect(battle.nodeId).toBe('tutorial')
  expect(battle.flags.trustedSera).toBe(false)
  expect(battle.history).toHaveLength(5)
  expect(skipStory(battle)).toBe(battle)
  const archiveFight = skipStory(goTo(newProgress(), 'archiveProof'))
  expect(archiveFight.nodeId).toBe('archiveLockFight')
  const chapterOne = skipStory(goTo(archiveFight, 'archiveLockAfter'))
  expect(chapterOne.flags.recruitedLucia).toBe(true)
  expect(chapterOne.nodeId).toBe('motherFight')
})

it('스토리 영입 시 전용 카드 다섯 종과 열두 장으로 해금한다', () => {
  const start = newProgress()
  expect(start.deck).toEqual(defaultDeck('ian'))
  expect(start.collection.some(id => id.startsWith('sera_'))).toBe(false)
  const tutorial = story.tutorial
  if (tutorial.type !== 'battle') throw new Error('튜토리얼 전투 누락')
  expect(encounterSetup(start, tutorial)).toMatchObject({ party: ['ian', 'sera'], deck: [...defaultDeck('ian'), ...defaultDeck('sera')], weapons: [] })
  const first = goTo(start, 'prologueClear')
  const second = goTo(first, 'join')
  const fourth = goTo(second, 'joinLucia')
  expect(first.flags.metLea).toBe(true)
  expect(isOwned(first, 'lea')).toBe(false)
  expect(first.deck).toHaveLength(24)
  expect(second.deck).toHaveLength(36)
  expect(fourth.deck).toHaveLength(48)
  expect(goTo(fourth, 'joinLucia').collection).toEqual(fourth.collection)
  expect(new Set(fourth.collection)).toEqual(new Set(['ian', 'sera', 'kain', 'lucia']
    .flatMap(owner => cardsByHero[owner as 'ian' | 'sera' | 'kain' | 'lucia'].map(card => card.id))))
})

it('소유한 캐릭터의 전용 무기만 장착하며 중복 및 미보유 장착을 저장에서 제거한다', () => {
  const start = newProgress()
  expect(setWeaponEquipped(start, 'ian', true).equippedWeapons).toEqual(['ian'])
  expect(setWeaponEquipped(start, 'sera', true)).toBe(start)
  const inventory = { ...start, summons: { ...start.summons, weapons: { ian: 2, sera: 1 } } }
  expect(setWeaponEquipped(inventory, 'sera', true)).toBe(inventory)
  const equipped = setWeaponEquipped(inventory, 'ian', true)
  expect(setWeaponEquipped(equipped, 'ian', true)).toBe(equipped)
  const tutorial = story.tutorial
  if (tutorial.type !== 'battle') throw new Error('튜토리얼 전투 누락')
  expect(encounterSetup(equipped, tutorial)?.weapons).toEqual(['ian'])
  const restored = parseSave(JSON.stringify({ version: saveVersion, settings: defaults,
    progress: { ...equipped, equippedWeapons: ['ian', 'ian', 'sera', 'kain'] } }))!.progress!
  expect(restored.equippedWeapons).toEqual(['ian'])
  expect(setWeaponEquipped(restored, 'ian', false).equippedWeapons).toEqual([])
})

it('미획득 및 빈 파티를 막고 이안 없이 편성한 결전 덱과 빈 자리를 복원한다', () => {
  const start = newProgress()
  expect(editParty(start, 'ian', false)).toBe(start)
  expect(editParty(start, 'lea', true)).toBe(start)
  expect(editDeck(start, 'lea_attack', true)).toBe(start)
  const recruited = goTo(goTo(goTo(start, 'prologueClear'), 'join'), 'joinLucia')
  const shorter = setFormation(recruited, ['kain', null, 'sera', 'lucia'])
  const regular = story.eaterFight
  const final = story.motherFight
  if (regular.type !== 'battle' || final.type !== 'battle') throw new Error('전투 누락')
  expect(encounterSetup(shorter, regular)?.deck.some(id => id.startsWith('ian_'))).toBe(false)
  expect(encounterSetup(start, final)).toBeNull()
  expect(encounterSetup(shorter, final)?.deck).toHaveLength(36)
  expect(encounterSetup(shorter, final)?.party).toEqual(['kain', 'sera', 'lucia'])
  const loaded = parseSave(JSON.stringify({ version: saveVersion, progress: shorter, settings: defaults }))
  expect(formationOf(loaded!.progress!)).toEqual(['kain', null, 'sera', 'lucia'])
  expect(setFormation(recruited, ['ian', 'ian', null, null])).toBe(recruited)
  expect(setFormation(recruited, ['lea', null, null, null])).toBe(recruited)
})

it('덱 한도와 필살기 2장을 강제한다', () => {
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
  expect(migrated?.progress?.deck).toHaveLength(48)
  expect(migrated?.progress?.collection.filter(id => id === 'ian_skill1')).toHaveLength(2)
  expect(parseSave(JSON.stringify(migrated))).toEqual(migrated)
  const v1 = parseSave(wrap(1, { ...legacy, party: ['ian', 'sera', 'kain'], flags: { recruitedKain: true } }))
  expect(v1?.progress?.party).toEqual(['ian', 'sera', 'kain'])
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
  expect(loaded?.settings).toMatchObject({ profileBio: '기록을 찾아서', profileHeroes: ['ian', null, null], featuredHero: 'ian' })
  expect(loaded?.settings.profileAvatar).toBeUndefined()
  expect(loaded?.progress?.party).toEqual(['ian'])
  const damaged = { ...save, settings: { ...save.settings, profileAvatar: 'unknown', profileHeroes: ['ian', 'ian', 'unknown'], featuredHero: 'lea' } }
  const repaired = parseSave(JSON.stringify(damaged))
  expect(repaired?.settings.profileAvatar).toBeUndefined()
  expect(repaired?.settings.profileHeroes).toEqual(['ian', null, null])
  expect(repaired?.settings.featuredHero).toBeUndefined()
})

it('경험치로 성장하고 60레벨에서 멈추며 기존 세이브의 레벨을 보존한다', () => {
  const start = newProgress()
  expect(playerLevel(start)).toBe(1)
  const joined = goTo(goTo(start, 'prologueClear'), 'join')
  expect(playerLevel(joined)).toBe(2)
  const clear = goTo(goTo(joined, 'joinLucia'), 'clear')
  expect(playerLevel(clear)).toBe(3)
  expect(playerLevel(applyReward(clear, { xp: 999999, gold: 0, memory: 0 }))).toBe(60)
  const legacy = parseSave(JSON.stringify({ version: saveVersion, settings: defaults, progress: { ...clear, xp: undefined, clearedBattles: undefined } }))!
  expect(playerLevel(legacy.progress!)).toBe(5)
  expect(legacy.progress?.nodeId).toBe('preview')
  expect(advance(legacy.progress!).chapter).toBe(2)
})

it('전투와 챕터 보상은 최초 완료 시 자동 지급하며 업적은 수령 요청으로 한 번 지급한다', () => {
  const start = newProgress()
  expect(claimAchievement(start, 'clearedPrologue')).toBe(start)
  const won = finishStoryBattle(goTo(start, 'tutorial'), 0)
  expect(won.wallet).toEqual({ gold: 420, memory: 80 })
  expect(finishStoryBattle(goTo(won, 'tutorial'), 0).wallet).toEqual(won.wallet)
  const completed = goTo(won, 'prologueClear')
  expect(completed.xp - won.xp).toBe(chapterReward(0).xp)
  expect(goTo(completed, 'prologueClear').xp).toBe(completed.xp)
  const achievement = achievements[0]
  expect(achievementStatus(completed, achievement)).toBe('ready')
  const claimed = claimAchievement(completed, achievement.id)
  expect(claimed.wallet.memory - completed.wallet.memory).toBe(achievement.reward.memory)
  expect(claimAchievement(claimed, achievement.id)).toBe(claimed)
  const reloaded = parseSave(JSON.stringify({ version: saveVersion, settings: defaults, progress: claimed }))
  expect(achievementStatus(reloaded!.progress!, achievement)).toBe('claimed')
})

it('골드와 기억 저장량을 복원하고 기존 세이브에는 0을 사용한다', () => {
  const start = newProgress()
  const raw = (progress: unknown) => JSON.stringify({ version: saveVersion, settings: defaults, progress })
  const { wallet, ...legacy } = start
  expect(parseSave(raw(legacy))?.progress?.wallet).toEqual(wallet)
  expect(parseSave(raw({ ...start, wallet: { gold: 300, memory: 12 } }))?.progress?.wallet).toEqual({ gold: 300, memory: 12 })
  expect(parseSave(raw({ ...start, wallet: { gold: -1, memory: 1.5 } }))?.progress?.wallet).toEqual(wallet)
})
