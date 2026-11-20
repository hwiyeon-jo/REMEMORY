import { createSaveDatabase } from './game/saveDatabase'
import { summon } from './game/summon'
import type { Banner, SummonCount, SummonResult } from './game/summon'
import { claimEvent } from './game/events'
import type { EventId } from './game/events'
import { create } from 'zustand'
import { story } from './data/story'
import { createBattle, endPlayerTurn, playCard } from './game/battle'
import { advance, defaults, editDeck, editParty, encounterSetup, goTo, isOwned, maxNicknameLength, newProgress, saveVersion, validateHeroSettings } from './game/progress'
import { accessAccount, activeAccount, canImportLegacy, setActiveAccount } from './game/accounts'
import type { AccountInput } from './game/accounts'
import type { Progress, Save, Settings } from './game/progress'
import type { RosterId } from './data/roster'
import { cardById } from './data/cards'
import type { Battle, CardSelection } from './game/types'

const emptySave: Save = { version: saveVersion, progress: null, settings: defaults }
const legacyDatabase = createSaveDatabase(emptySave)
type StorageState = 'loading' | 'ok' | 'invalid' | 'unavailable'

function recordLoginDay(save: Save): Save {
  const current = new Date()
  const today = [current.getFullYear(), current.getMonth() + 1, current.getDate()].map(value => String(value).padStart(2, '0')).join('-')
  const days = save.settings.loginDays ?? []
  return days.includes(today) ? save : { ...save, settings: { ...save.settings, loginDays: [...days, today] } }
}
interface Game {
  account: string | null
  legacyNickname: string | undefined
  legacyAvailable: boolean
  authenticate: (input: AccountInput) => Promise<void>
  logout: () => void
  save: Save
  storage: StorageState
  battle: Battle | null
  newGame: () => void
  reset: () => void
  settings: (patch: Partial<Settings>) => void
  advance: (choice?: number) => void
  startBattle: () => void
  abandonBattle: () => void
  play: (index: number, target?: CardSelection) => void
  endTurn: () => void
  claim: (id?: string) => void
  summon: (banner: Banner, count: SummonCount) => SummonResult[] | undefined
  claimEvent: (id: EventId) => void
  deck: (id: string, add: boolean) => void
  party: (id: RosterId, add: boolean) => void
}

export const useGame = create<Game>((set, get) => {
  let revision = 0
  const restoredAccount = activeAccount()
  let database = restoredAccount ? createSaveDatabase(emptySave, restoredAccount) : legacyDatabase
  function persist(save: Save) {
    const current = ++revision
    set({ save })
    void database.write(save).then(available => {
      if (current === revision) set({ storage: available ? 'ok' : 'unavailable' })
    })
  }

  function activate(account: string, loaded: Awaited<ReturnType<typeof database.load>>) {
    ++revision
    set({ ...loaded, account, battle: null })
    if (loaded.save.progress) {
      const dated = recordLoginDay(loaded.save)
      if (dated !== loaded.save) persist(dated)
    }
  }
  let legacy = emptySave
  const legacyReady = legacyDatabase.load().then(loaded => {
    legacy = loaded.save
    set({ legacyAvailable: !!legacy.progress && canImportLegacy(), legacyNickname: legacy.settings.nickname })
    if (!restoredAccount) set({ storage: loaded.storage })
  })
  if (restoredAccount) void database.load().then(loaded => activate(restoredAccount, loaded))
  const update = (progress: Progress) => persist({ ...get().save, progress })
  function resolve(battle: Battle) {
    set({ battle })
    const progress = get().save.progress
    if (!progress || battle.result !== 'victory') return
    const node = story[progress.nodeId]
    if (node.type === 'battle') update(goTo({ ...progress, oblivion: battle.oblivion }, node.next))
  }

  return {
    account: restoredAccount,
    legacyAvailable: false,
    legacyNickname: undefined,
    authenticate: async input => {
      await legacyReady
      const username = await accessAccount(input, async (id, importLegacy) => {
        const base = importLegacy && legacy.progress ? legacy : emptySave
        const nickname = input.nickname.trim() || (importLegacy ? base.settings.nickname : undefined)
        if (!nickname || nickname.length > maxNicknameLength) throw new Error('닉네임을 확인해 주세요.')
        const created = recordLoginDay({ ...base, progress: base.progress ?? newProgress(), settings: { ...base.settings, nickname } })
        if (!await createSaveDatabase(emptySave, id).write(created)) throw new Error('계정의 기록을 저장할 수 없습니다.')
      })
      const accountDatabase = createSaveDatabase(emptySave, username)
      const loaded = await accountDatabase.load()
      setActiveAccount(username)
      database = accountDatabase
      activate(username, loaded)
      set({ legacyAvailable: !!legacy.progress && canImportLegacy() })
    },
    logout: () => {
      setActiveAccount(null)
      ++revision
      set({ account: null, save: emptySave, battle: null, storage: 'ok' })
    },
    save: emptySave,
    storage: 'loading',
    battle: null,
    newGame: () => { set({ battle: null }); persist(recordLoginDay({ ...get().save, progress: newProgress() })) },
    reset: () => {
      set({ battle: null })
      persist({ version: saveVersion, progress: null, settings: { ...defaults, nickname: get().save.settings.nickname } })
    },
    settings: patch => {
      const { save } = get()
      persist({ ...save, settings: validateHeroSettings({ ...save.settings, ...patch }, save.progress) })
    },
    advance: choice => {
      const progress = get().save.progress
      if (progress) update(advance(progress, choice))
    },
    startBattle: () => {
      const { save, battle } = get()
      const p = save.progress
      if (!p || battle?.result === 'playing') return
      const node = story[p.nodeId]
      if (node.type !== 'battle') return
      const setup = encounterSetup(p, node)
      if (!setup) return
      persist(save)
      set({ battle: createBattle(setup.party, node.enemies, setup.deck, p.oblivion, Date.now() >>> 0) })
    },
    abandonBattle: () => set({ battle: null }),
    play: (index, target) => {
      const battle = get().battle
      if (battle?.result === 'playing') resolve(playCard(battle, index, target))
    },
    endTurn: () => {
      const battle = get().battle
      if (battle?.result === 'playing') resolve(endPlayerTurn(battle))
    },
    summon: (banner, count) => {
      const { save, battle } = get()
      if (!save.progress || battle?.result === 'playing') return
      const outcome = summon(save.progress, banner, count)
      if (!outcome) return
      update(outcome.progress)
      return outcome.results
    },
    claimEvent: id => {
      const { progress } = get().save
      if (!progress) return
      const next = claimEvent(progress, id)
      if (next !== progress) update(next)
    },
    claim: id => {
      const p = get().save.progress
      if (!p) return
      const node = story[p.nodeId]
      if (node.type !== 'reward' || (id !== undefined && !node.cards.includes(id))) return
      if (id && (!cardById[id].ownerId || !isOwned(p, cardById[id].ownerId!))) return
      update(goTo({ ...p, collection: id ? [...p.collection, id] : p.collection }, node.next))
      set({ battle: null })
    },
    party: (id, add) => {
      const p = get().save.progress
      if (p && get().battle?.result !== 'playing') update(editParty(p, id, add))
    },
    deck: (id, add) => {
      const p = get().save.progress
      if (p && get().battle?.result !== 'playing') update(editDeck(p, id, add))
    },
  }
})
