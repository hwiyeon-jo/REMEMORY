import { defaultDeck } from '../data/cards'
import { recruitment, rosterIds } from '../data/roster'
import type { RosterId } from '../data/roster'
import type { Progress } from './progress'

export const summonCost = 160
export const srPity = 10
export const ssrPity = 70
export const ssrRate = .01
export const srRate = .09
export const pickupRate = .5
export const summonHistoryLimit = 100
export const standardHeroes = rosterIds.filter(id => recruitment[id] === '상시')
const limitedPickups = ['noah', 'erika'] as const
export type Pickup = (typeof limitedPickups)[number]
export type Banner = { kind: 'standard' } | { kind: 'character' | 'weapon'; featured: Pickup }
export type SummonCount = 1 | 5
type Pity = { sinceSsr: number; sinceSr: number; guaranteed: boolean }
export const emptyPity: Pity = { sinceSsr: 0, sinceSr: 0, guaranteed: false }
export type SummonState = {
  pity: Partial<Record<Banner['kind'], Pity>>
  heroes: RosterId[]
  weapons: Partial<Record<RosterId, number>>
  history: SummonHistoryEntry[]
}
export const newSummonState = (): SummonState => ({ pity: {}, heroes: [], weapons: {}, history: [] })
export type SummonResult =
  | { rarity: 'R' | 'SR'; gold: number }
  | { rarity: 'SSR'; kind: 'character' | 'weapon'; owner: RosterId; duplicate: boolean; gold: number }
export type SummonHistoryEntry = { at: number; banner: Banner; result: SummonResult }

const object = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
const count = (value: unknown, max: number) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? Math.min(value, max) : 0

function parseHistory(value: unknown): SummonHistoryEntry[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, summonHistoryLimit).flatMap<SummonHistoryEntry>(raw => {
    const entry = object(raw)
    const at = count(entry.at, 8.64e15)
    const { kind, featured } = object(entry.banner)
    const result = object(entry.result)
    const pickup = limitedPickups.find(id => id === featured)
    const banner: Banner | undefined = kind === 'standard' ? { kind } :
      (kind === 'character' || kind === 'weapon') && pickup ? { kind, featured: pickup } : undefined
    if (!at || !banner) return []
    const gold = count(result.gold, Number.MAX_SAFE_INTEGER)
    if (result.rarity === 'R' || result.rarity === 'SR') return [{ at, banner, result: { rarity: result.rarity, gold } }]
    const owner = rosterIds.find(id => id === result.owner)
    if (result.rarity !== 'SSR' || !owner || (result.kind !== 'character' && result.kind !== 'weapon')) return []
    return [{ at, banner, result: { rarity: 'SSR', kind: result.kind, owner, duplicate: result.duplicate === true, gold } }]
  })
}

export function parseSummons(value: unknown): SummonState {
  const data = object(value)
  const state = newSummonState()
  state.history = parseHistory(data.history)
  const savedPity = object(data.pity)
  const heroes = Array.isArray(data.heroes) ? data.heroes : []
  state.heroes = rosterIds.filter(id => recruitment[id] !== '기본' && heroes.includes(id))
  const savedWeapons = object(data.weapons)
  for (const id of rosterIds) {
    const copies = count(savedWeapons[id], Number.MAX_SAFE_INTEGER)
    if (copies) state.weapons[id] = copies
  }
  for (const kind of ['character', 'weapon', 'standard'] as const) {
    if (!Object.hasOwn(savedPity, kind)) continue
    const saved = object(savedPity[kind])
    const sinceSsr = count(saved.sinceSsr, ssrPity - 1)
    state.pity[kind] = {
      sinceSsr,
      sinceSr: Math.min(count(saved.sinceSr, srPity - 1), sinceSsr),
      guaranteed: kind !== 'standard' && saved.guaranteed === true,
    }
  }
  return state
}

export function summon(progress: Progress, banner: Banner, pulls: SummonCount, random = Math.random, at = Date.now()) {
  const cost = summonCost * pulls
  if ((pulls !== 1 && pulls !== 5) || progress.wallet.memory < cost) return null
  const state = progress.summons
  const heroes = [...state.heroes]
  const weapons = { ...state.weapons }
  const collection = [...progress.collection]
  const results: SummonResult[] = []
  let pity = state.pity[banner.kind] ?? emptyPity
  let gold = progress.wallet.gold
  for (let i = 0; i < pulls; i++) {
    const roll = random()
    if (pity.sinceSsr >= ssrPity - 1 || roll < ssrRate) {
      const isPickup = banner.kind !== 'standard' && (pity.guaranteed || random() < pickupRate)
      const owner = isPickup ? banner.featured : standardHeroes[Math.floor(random() * standardHeroes.length)]
      const kind = banner.kind === 'weapon' ? 'weapon' : 'character'
      const duplicate = kind === 'weapon' ? (weapons[owner] ?? 0) > 0 : heroes.includes(owner)
      const bonus = kind === 'character' && duplicate ? 1500 : 0
      if (kind === 'weapon') weapons[owner] = Math.min((weapons[owner] ?? 0) + 1, Number.MAX_SAFE_INTEGER)
      else if (!duplicate) {
        heroes.push(owner)
        collection.push(...defaultDeck(owner))
      }
      pity = { sinceSsr: 0, sinceSr: 0, guaranteed: banner.kind !== 'standard' && !isPickup }
      results.push({ rarity: 'SSR', kind, owner, duplicate, gold: bonus })
      gold += bonus
    } else {
      const sr = pity.sinceSr >= srPity - 1 || roll < ssrRate + srRate
      const bonus = sr ? 500 : 100
      pity = { ...pity, sinceSsr: pity.sinceSsr + 1, sinceSr: sr ? 0 : pity.sinceSr + 1 }
      results.push({ rarity: sr ? 'SR' : 'R', gold: bonus })
      gold += bonus
    }
  }
  const next: Progress = {
    ...progress, collection,
    wallet: { memory: progress.wallet.memory - cost, gold: Math.min(gold, Number.MAX_SAFE_INTEGER) },
    summons: {
      heroes, weapons, pity: { ...state.pity, [banner.kind]: pity },
      history: [...results.map(result => ({ at, banner, result })).reverse(), ...state.history].slice(0, summonHistoryLimit),
    },
  }
  return { progress: next, results }
}

