import { promotionSteps, roster, rosterIds, storyHeroes } from '../data/roster'
import type { HeroPromotions, RosterId } from '../data/roster'
import { outfitOwners } from '../data/outfits'
import type { OutfitOwner } from '../data/outfits'
import { encounterBalance } from '../data/encounterBalance'
import { cardById, defaultDeck, limitCopies, maxCardsPerHero, maxDeck, maxParty } from '../data/cards'
import { chapterFlags, firstNode, story, storyFlags } from '../data/story'
import type { Chapter, Flag, Node } from '../data/story'
import { clampOblivion } from './battle'
import type { HeroId } from './types'
import { newSummonState, parseSummons } from './summon'
import type { SummonState } from './summon'
import { eventRewards } from './events'
import type { EventId } from './events'

export type ProfileHeroes = [RosterId | null, RosterId | null, RosterId | null]
export type FormationSlots = (RosterId | null)[]
export const maxBioLength = 120
export interface Settings { speed: 'instant' | 'fast' | 'normal'; reducedMotion: boolean; volume: number; nickname?: string; loginDays?: string[]; profileBio?: string; profileAvatar?: RosterId; profileHeroes?: ProfileHeroes; featuredHero?: RosterId; welcomeMailClaimed?: boolean; activeOutfits?: OutfitOwner[] }
export const maxNicknameLength = 20
export const defaults: Settings = { speed: 'normal', reducedMotion: false, volume: 75 }
export const emptyWallet = { gold: 0, memory: 0 } as const
export interface Wallet { gold: number; memory: number }

export interface Progress {
  wallet: Wallet
  promotions: HeroPromotions
  xp: number
  clearedBattles: string[]
  claimedAchievements: string[]
  equippedWeapons: RosterId[]
  summons: SummonState
  claimedEvents: EventId[]
  chapter: Chapter
  nodeId: string
  flags: Partial<Record<Flag, boolean>>
  collection: string[]
  deck: string[]
  party: HeroId[]
  formationSlots?: FormationSlots
  oblivion: number
  history: string[]
}
export const playerMilestones = ['clearedPrologue', 'recruitedKain', 'recruitedLucia', 'clearedChapterOne'] as const satisfies readonly Flag[]
export const maxPlayerLevel = 60
export const xpPerLevel = 500
const maxXp = (maxPlayerLevel - 1) * xpPerLevel

export function playerLevel(progress: Progress) {
  return Math.min(maxPlayerLevel, 1 + Math.floor(progress.xp / xpPerLevel))
}

export interface ProgressReward { xp: number; gold: number; memory: number }

export function applyReward(progress: Progress, reward: ProgressReward): Progress {
  return { ...progress, xp: Math.min(maxXp, progress.xp + reward.xp), wallet: {
    gold: Math.min(Number.MAX_SAFE_INTEGER, progress.wallet.gold + reward.gold),
    memory: Math.min(Number.MAX_SAFE_INTEGER, progress.wallet.memory + reward.memory),
  } }
}

export function chapterReward(chapter: Chapter): ProgressReward {
  return { xp: 500 + 400 * chapter, gold: 600 + 350 * chapter, memory: 120 + 80 * chapter }
}

export function battleReward(chapter: Chapter): ProgressReward {
  return { xp: 300 + 300 * chapter, gold: 420 + 280 * chapter, memory: 80 + 60 * chapter }
}

export function finishStoryBattle(progress: Progress, oblivion: number): Progress {
  const node = story[progress.nodeId]
  if (node.type !== 'battle') return progress
  const completed = { ...progress, oblivion }
  const rewarded = progress.clearedBattles.includes(progress.nodeId) ? completed : applyReward({
    ...completed, clearedBattles: [...progress.clearedBattles, progress.nodeId],
  }, battleReward(node.chapter))
  return goTo(rewarded, node.next)
}

export const saveVersion = 3
export interface Save { version: typeof saveVersion; progress: Progress | null; settings: Settings }

export function newProgress(): Progress {
  return { wallet: { ...emptyWallet }, promotions: {}, xp: 0, clearedBattles: [], claimedAchievements: [], equippedWeapons: [],
    summons: { ...newSummonState(), weapons: { ian: 1 } }, claimedEvents: [], chapter: 0, nodeId: firstNode, flags: {}, collection: defaultDeck('ian'), deck: defaultDeck('ian'),
    party: ['ian'], oblivion: 0, history: [] }
}

export function textOf(progress: Progress) {
  const node = story[progress.nodeId]
  if ((node.type === 'dialogue' || node.type === 'ending') && node.alternate && progress.flags[node.alternate.flag]) return node.alternate.text
  return 'text' in node ? node.text : ''
}

export function isOwned(progress: Progress, id: RosterId) {
  const acquisition = roster[id].acquisition
  return acquisition.type === 'start' || (acquisition.type === 'story' && progress.flags[acquisition.flag] === true) ||
    progress.summons.heroes.includes(id)
}

export function promoteHero(progress: Progress, id: RosterId, free = false): Progress {
  if (!Object.hasOwn(roster, id) || !isOwned(progress, id)) return progress
  const rank = progress.promotions[id] ?? 0
  const next = promotionSteps[rank]
  if (!next || (!free && progress.wallet.gold < next.gold)) return progress
  return {
    ...progress,
    promotions: { ...progress.promotions, [id]: rank + 1 },
    wallet: free ? progress.wallet : { ...progress.wallet, gold: progress.wallet.gold - next.gold },
  }
}

function grantSignatureWeapon(progress: Progress, owner: HeroId): Progress {
  if (progress.summons.weapons[owner]) return progress
  return { ...progress, summons: { ...progress.summons, weapons: { ...progress.summons.weapons, [owner]: 1 } } }
}

export function validateHeroSettings(settings: Settings, progress: Progress | null): Settings {
  const owned = (id: RosterId | null | undefined): id is RosterId => !!id && !!progress && isOwned(progress, id)
  const heroes = settings.profileHeroes
  const outfits = settings.activeOutfits
  return {
    ...settings,
    profileAvatar: owned(settings.profileAvatar) ? settings.profileAvatar : undefined,
    featuredHero: owned(settings.featuredHero) ? settings.featuredHero : undefined,
    activeOutfits: outfits && outfitOwners.filter(id => owned(id) && outfits.includes(id)),
    profileHeroes: heroes && [owned(heroes[0]) ? heroes[0] : null, owned(heroes[1]) ? heroes[1] : null, owned(heroes[2]) ? heroes[2] : null],
  }
}

function recruit(progress: Progress, id: HeroId): Progress {
  const deck = defaultDeck(id)
  const withCards = {
    ...progress,
    collection: [...progress.collection, ...deck],
    deck: [...progress.deck, ...deck],
  }
  return editParty(grantSignatureWeapon(withCards, id), id, true)
}

export function formationOf(progress: Progress): FormationSlots {
  return progress.formationSlots ?? Array.from({ length: maxParty }, (_, index) => progress.party[index] ?? null)
}

export function setFormation(progress: Progress, slots: FormationSlots): Progress {
  const party = slots.filter((id): id is RosterId => id !== null)
  if (slots.length !== maxParty || !validParty(party) || party.some(id => !isOwned(progress, id))) return progress
  if (slots.every((id, index) => id === formationOf(progress)[index])) return progress
  return {
    ...progress,
    party,
    formationSlots: [...slots],
  }
}
export function editParty(progress: Progress, id: RosterId, add: boolean): Progress {
  if (!isOwned(progress, id)) return progress
  const slots = [...formationOf(progress)]
  const index = slots.indexOf(id)
  const target = add ? slots.indexOf(null) : index
  if (target < 0 || (add && index >= 0)) return progress
  slots[target] = add ? id : null
  return setFormation(progress, slots)
}

export function setWeaponEquipped(progress: Progress, owner: RosterId, equipped: boolean): Progress {
  if (!isOwned(progress, owner) || !progress.summons.weapons[owner] ||
      progress.equippedWeapons.includes(owner) === equipped) return progress
  return { ...progress, equippedWeapons: equipped ? [...progress.equippedWeapons, owner] :
    progress.equippedWeapons.filter(id => id !== owner) }
}

export function encounterSetup(progress: Progress, node: Extract<Node, { type: 'battle' }>) {
  if (node.finale && !storyHeroes.every(id => isOwned(progress, id))) return null
  const party = [...new Set([...progress.party, ...(node.guests ?? [])])].slice(0, maxParty)
  const deck = party.flatMap(defaultDeck)
  return { party, deck, weapons: party.filter(id => progress.equippedWeapons.includes(id)), balance: encounterBalance(node) }
}

export function goTo(progress: Progress, id: string): Progress {
  if (!Object.hasOwn(story, id)) return progress
  const node = story[id]
  const next = { ...progress, nodeId: id, chapter: node.chapter }
  if (node.type !== 'flag') return next
  next.flags = { ...next.flags, [node.flag]: true }
  let updated: Progress = next
  if (!progress.flags[node.flag]) {
    if (node.flag === 'clearedPrologue') updated = recruit(next, 'sera')
    if (node.flag === 'recruitedKain') updated = recruit(next, 'kain')
    if (node.flag === 'recruitedLucia') updated = recruit(next, 'lucia')
    if (chapterFlags[node.chapter] === node.flag) updated = applyReward(updated, chapterReward(node.chapter))
  }
  return goTo(updated, node.next)
}
export function advance(progress: Progress, choice?: number) {
  const node = story[progress.nodeId]
  const line = textOf(progress)
  const update = { ...progress, history: [...progress.history, node.type === 'dialogue' ? node.speaker + ' · ' + line : line] }
  if (node.type === 'choice') {
    const option = choice === undefined ? undefined : node.options[choice]
    if (!option) return progress
    return goTo({ ...update, flags: { ...update.flags, [option.flag]: option.value },
      history: [...update.history, '선택 · ' + option.label],
      oblivion: clampOblivion(progress.oblivion + (option.oblivion ?? 0)) }, option.next)
  }
  if (node.type === 'dialogue' || node.type === 'narration') return goTo(update, node.next)
  return progress
}

export function skipStory(progress: Progress): Progress {
  let current = progress
  const visited = new Set<string>()
  while (!visited.has(current.nodeId)) {
    const node = story[current.nodeId]
    if (node.type !== 'narration' && node.type !== 'dialogue') break
    visited.add(current.nodeId)
    current = advance(current)
  }
  return current
}

export function copies(cards: string[], id: string) {
  return cards.filter(card => card === id).length
}

export function equippedCount(deck: string[], owner: HeroId) {
  return deck.filter(id => cardById[id].ownerId === owner).length
}

export function editDeck(progress: Progress, id: string, add: boolean): Progress {
  const card = Object.hasOwn(cardById, id) ? cardById[id] : undefined
  if (!card?.ownerId || card.slot === 'curse' || !isOwned(progress, card.ownerId)) return progress
  const index = progress.deck.indexOf(id)
  if (add && progress.deck.length < maxDeck && equippedCount(progress.deck, card.ownerId) < maxCardsPerHero &&
      copies(progress.deck, id) < Math.min(copies(progress.collection, id), limitCopies[card.slot])) {
    return { ...progress, deck: [...progress.deck, id] }
  }
  if (!add && index >= 0 && equippedCount(progress.deck, card.ownerId) > 1) {
    return { ...progress, deck: progress.deck.filter((_, position) => position !== index) }
  }
  return progress
}

export function adminProgress(): Progress {
  const progress = newProgress()
  const flags = Object.fromEntries(storyFlags.map(flag => [flag, true]))
  return goTo({
    ...progress,
    flags,
    party: [...storyHeroes],
    deck: storyHeroes.flatMap(defaultDeck),
    collection: rosterIds.flatMap(defaultDeck),
    summons: { ...progress.summons, heroes: [...rosterIds], weapons: Object.fromEntries(rosterIds.map(id => [id, 1])) },
    wallet: { gold: Number.MAX_SAFE_INTEGER, memory: Number.MAX_SAFE_INTEGER },
    xp: maxXp,
  }, 'ending')
}
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')
function isRosterId(value: unknown): value is RosterId {
  return typeof value === 'string' && Object.hasOwn(roster, value)
}
function validParty(value: unknown): value is HeroId[] {
  return strings(value) && value.length > 0 && value.length <= maxParty &&
    new Set(value).size === value.length && value.every(id => Object.hasOwn(roster, id))
}

const legacyIds: Record<string, string> = {
  'memory-slash': 'ian_attack', 'broken-self': 'ian_skill1', 'warmth': 'sera_skill1', 'silence': 'kain_skill2',
  'forgery': 'ian_skill2', 'false-truth': 'ian_skill1', 'thirteenth': 'ian_skill3', 'bandage': 'sera_skill1',
  'lantern': 'sera_defense', 'trace': 'ian_skill2', 'seal': 'ian_attack', 'glass': 'ian_attack',
  'vow': 'sera_skill3', 'revolver': 'kain_attack', 'red-warrant': 'kain_skill1', 'brace': 'kain_defense',
  'mirror': 'ian_skill2', 'anchor': 'sera_skill2', 'reprise': 'ian_defense', 'ink': 'lucia_attack',
  'citation': 'lucia_skill2', 'redaction': 'lucia_skill3',
}
const legacyAfterCourt = ['eaterFight', 'eaterReward', 'motherVoice', 'motherFight', 'motherReward', 'repeat', 'preview']
const legacyFinale = ['motherVoice', 'motherFight', 'motherReward', 'repeat', 'preview']

function migrateLegacy(progress: Progress, version: number) {
  let next = progress
  if (version === 1 && progress.chapter === 0) next = { ...next, party: ['ian'] }
  if (version === 1 && progress.chapter === 1) {
    const flags = { ...next.flags, clearedPrologue: true, metLea: true }
    if (legacyAfterCourt.includes(next.nodeId)) flags.metAdel = true
    if (legacyFinale.includes(next.nodeId)) flags.recruitedLucia = true
    next = { ...next, flags }
    if (next.nodeId === 'kain' && !flags.recruitedKain) next = goTo(next, 'leaMeet')
  }
  const owners = storyHeroes.filter(id => isOwned(next, id))
  const unlocked = new Set<HeroId>(owners)
  const collection = next.collection.filter(id => unlocked.has(cardById[id].ownerId!))
  for (const owner of owners) {
    const defaults = defaultDeck(owner)
    for (const id of new Set(defaults)) {
      const missing = copies(defaults, id) - copies(collection, id)
      if (missing > 0) collection.push(...Array<string>(missing).fill(id))
    }
  }
  // Preserve the old deck order where possible. Fill unused slots with the new default kit.
  const draft = { ...next, collection, deck: [] as string[] }
  for (const owner of owners) {
    const oldDeck = [...next.deck].filter(id => cardById[id].ownerId === owner)
    const standard = defaultDeck(owner)
    for (const id of [...oldDeck, ...standard]) {
      if (equippedCount(draft.deck, owner) >= maxCardsPerHero) break
      const card = cardById[id]
      const limit = Math.min(copies(collection, id), card.slot === 'curse' ? 0 : limitCopies[card.slot])
      // Reserve a slot for every new definition so migrated players can try all five cards.
      const missing = new Set(standard.filter(candidate => candidate !== id && !draft.deck.includes(candidate))).size
      if (copies(draft.deck, id) < limit && equippedCount(draft.deck, owner) + missing < maxCardsPerHero) draft.deck.push(id)
    }
  }
  return goTo(draft, draft.nodeId)
}

export function parseSave(raw: string): Save | null {
  try {
    const value: unknown = JSON.parse(raw)
    if (!record(value) || (value.version !== 1 && value.version !== 2 && value.version !== saveVersion) || !record(value.settings)) return null
    const { speed, reducedMotion, volume } = value.settings
    if ((speed !== 'normal' && speed !== 'fast' && speed !== 'instant') || typeof reducedMotion !== 'boolean' ||
        typeof volume !== 'number' || !Number.isFinite(volume) || volume < 0 || volume > 100) return null
    const nickname = typeof value.settings.nickname === 'string' ? value.settings.nickname.trim() : ''
    const settings: Settings = { speed, reducedMotion, volume }
    if (value.settings.welcomeMailClaimed === true) settings.welcomeMailClaimed = true
    if (nickname && nickname.length <= maxNicknameLength) settings.nickname = nickname
    if (strings(value.settings.loginDays)) {
      settings.loginDays = [...new Set(value.settings.loginDays.filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)))]
    }
    const { profileBio, profileAvatar, profileHeroes, featuredHero } = value.settings
    if (typeof profileBio === 'string') settings.profileBio = profileBio.trim().slice(0, maxBioLength)
    if (isRosterId(profileAvatar)) settings.profileAvatar = profileAvatar
    if (isRosterId(featuredHero)) settings.featuredHero = featuredHero
    const activeOutfits = value.settings.activeOutfits
    if (strings(activeOutfits)) settings.activeOutfits = outfitOwners.filter(id => activeOutfits.includes(id))
    if (Array.isArray(profileHeroes) && profileHeroes.length === 3) {
      const [first, second, third] = profileHeroes.map(id => isRosterId(id) ? id : null)
      settings.profileHeroes = [first, second === first ? null : second, third === first || third === second ? null : third]
    }
    const p = value.progress
    if (p === null) return { version: saveVersion, settings: validateHeroSettings(settings, null), progress: null }
    if (!record(p) || typeof p.nodeId !== 'string' || !Object.hasOwn(story, p.nodeId) ||
        p.chapter !== story[p.nodeId].chapter || story[p.nodeId].type === 'flag' ||
        !record(p.flags) || !Object.entries(p.flags).every(([key, item]) => storyFlags.some(flag => flag === key) && typeof item === 'boolean') ||
        !strings(p.deck) || !strings(p.collection) || p.deck.length > maxDeck || !validParty(p.party) ||
        typeof p.oblivion !== 'number' || !Number.isFinite(p.oblivion) || clampOblivion(p.oblivion) !== p.oblivion ||
        !strings(p.history)) return null
    const legacy = value.version !== saveVersion
    const savedDeck = p.deck
    const savedCollection = p.collection
    if (savedDeck.some(id => copies(savedDeck, id) > copies(savedCollection, id))) return null
    const resolve = (id: string) => legacy && Object.hasOwn(legacyIds, id) ? legacyIds[id] : id
    const deck = p.deck.map(resolve)
    const collection = p.collection.map(resolve)
    if ([...deck, ...collection].some(id => !Object.hasOwn(cardById, id) || !cardById[id].ownerId)) return null
    const storedWallet = record(p.wallet) ? p.wallet : {}
    const amount = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
    const wallet = { gold: amount(storedWallet.gold), memory: amount(storedWallet.memory) }
    const savedEvents = strings(p.claimedEvents) ? p.claimedEvents : []
    const claimedEvents = eventRewards.map(event => event.id).filter(id => savedEvents.includes(id))
    const flags = p.flags
    const xp = p.xp === undefined ? playerMilestones.filter(flag => flags[flag] === true).length * xpPerLevel : Math.min(maxXp, amount(p.xp))
    const clearedBattles = strings(p.clearedBattles) ? [...new Set(p.clearedBattles.filter(id => Object.hasOwn(story, id) && story[id].type === 'battle'))] :
      Object.entries(story).filter(([, node]) => node.type === 'battle' && (flags[chapterFlags[node.chapter]] || node.next === p.nodeId)).map(([id]) => id)
    const claimedAchievements = strings(p.claimedAchievements) ? [...new Set(p.claimedAchievements)] : []
    const progress: Progress = { wallet, promotions: {}, xp, clearedBattles, claimedAchievements, equippedWeapons: [], summons: parseSummons(p.summons), claimedEvents, chapter: story[p.nodeId].chapter, nodeId: p.nodeId, flags,
      deck, collection, party: p.party, oblivion: p.oblivion, history: p.history }
    if (Array.isArray(p.formationSlots) && p.formationSlots.length === maxParty &&
        p.formationSlots.every(id => id === null || isRosterId(id)) &&
        p.formationSlots.filter(id => id !== null).every((id, index) => id === progress.party[index]) &&
        p.formationSlots.filter(id => id !== null).length === progress.party.length) {
      progress.formationSlots = p.formationSlots
    }
    if (value.version === 1) {
      const expected = p.flags.recruitedKain ? ['ian', 'sera', 'kain'] : ['ian', 'sera']
      if (progress.party.join(',') !== expected.join(',')) return null
    }
    const migrated = storyHeroes.reduce((current, owner) => isOwned(current, owner)
      ? grantSignatureWeapon(current, owner) : current, legacy ? migrateLegacy(progress, value.version) : progress)
    const savedWeapons = strings(p.equippedWeapons) ? p.equippedWeapons : []
    const savedPromotions = record(p.promotions) ? p.promotions : {}
    for (const id of rosterIds) {
      const rank = amount(savedPromotions[id])
      if (rank > 0 && rank <= promotionSteps.length && isOwned(migrated, id)) migrated.promotions[id] = rank
    }
    migrated.equippedWeapons = [...new Set(savedWeapons)].filter(isRosterId)
      .filter(id => isOwned(migrated, id) && !!migrated.summons.weapons[id])
    if (migrated.party.some(id => !isOwned(migrated, id))) return null
    if (migrated.collection.some(id => !isOwned(migrated, cardById[id].ownerId!))) return null
    if (migrated.deck.some(id => {
      const card = cardById[id]
      return card.slot === 'curse' || equippedCount(migrated.deck, card.ownerId!) > maxCardsPerHero ||
        copies(migrated.deck, id) > limitCopies[card.slot]
    })) return null
    if (storyHeroes.some(id => isOwned(migrated, id) && !equippedCount(migrated.deck, id))) return null
    const node = story[migrated.nodeId]
    if (node.type === 'battle' && node.finale && !storyHeroes.every(id => isOwned(migrated, id))) return null
    const resumed = goTo(migrated, migrated.nodeId)
    return { version: saveVersion, settings: validateHeroSettings(settings, resumed), progress: resumed }
  } catch {
    return null
  }
}
