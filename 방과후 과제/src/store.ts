import { createSaveDatabase } from './game/saveDatabase'
import { summon } from './game/summon'
import type { Banner, SummonCount, SummonResult } from './game/summon'
import { claimEvent, claimWelcomeMail } from './game/events'
import { claimAchievement } from './game/achievements'
import type { EventId } from './game/events'
import { create } from 'zustand'
import { chapterStarts, story } from './data/story'
import { advanceEnemyTurn, beginEnemyTurn, createBattle, playCard } from './game/battle'
import { adminProgress, advance, defaults, editDeck, editParty, encounterSetup, finishStoryBattle, goTo, maxNicknameLength, newProgress, promoteHero, saveVersion, setFormation, setWeaponEquipped, skipStory, validateHeroSettings } from './game/progress'
import { accessAccount, activeAccount, adminAccountId, canImportLegacy, setActiveAccount } from './game/accounts'
import type { AccountInput } from './game/accounts'
import type { FormationSlots, Progress, Save, Settings } from './game/progress'
import type { RosterId } from './data/roster'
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
  skipStory: () => void
  startBattle: () => void
  abandonBattle: () => void
  openAdminStory: (nodeId: string) => void
  play: (index: number, target?: CardSelection) => void
  endTurn: () => void
  advanceEnemy: () => void
  claim: () => void
  summon: (banner: Banner, count: SummonCount) => SummonResult[] | undefined
  claimEvent: (id: EventId) => void
  claimAchievement: (id: string) => void
  claimWelcomeMail: () => void
  deck: (id: string, add: boolean) => void
  saveFormation: (slots: FormationSlots) => boolean
  equipWeapon: (owner: RosterId, equipped: boolean) => void
  promote: (id: RosterId) => void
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
    if (account === adminAccountId && !loaded.save.progress) {
      persist(recordLoginDay({ ...emptySave, progress: adminProgress(), settings: { ...defaults, nickname: '관리자' } }))
      return
    }
    if (account === adminAccountId && loaded.save.progress && !loaded.save.progress.flags.clearedChapterFive) {
      const admin = adminProgress()
      const existing = loaded.save.progress
      const progress = { ...existing, flags: { ...existing.flags, ...admin.flags }, xp: admin.xp }
      persist(recordLoginDay({ ...loaded.save, progress: existing.nodeId === 'preview' ? goTo(progress, 'ending') : progress }))
      return
    }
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
    const next = finishStoryBattle(progress, battle.oblivion)
    if (next !== progress) update(next)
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
      if (input.mode === 'register') {
        set({ legacyAvailable: !!legacy.progress && canImportLegacy() })
        return
      }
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
    newGame: () => {
      set({ battle: null })
      persist(recordLoginDay({ ...get().save, progress: get().account === adminAccountId ? adminProgress() : newProgress() }))
    },
    reset: () => {
      set({ battle: null })
      const { nickname, welcomeMailClaimed } = get().save.settings
      persist({ version: saveVersion, progress: null, settings: { ...defaults, nickname, welcomeMailClaimed } })
    },
    settings: patch => {
      const { save } = get()
      persist({ ...save, settings: validateHeroSettings({ ...save.settings, ...patch }, save.progress) })
    },
    advance: choice => {
      const progress = get().save.progress
      if (progress) update(advance(progress, choice))
    },
    skipStory: () => {
      const { progress } = get().save
      if (!progress) return
      const next = skipStory(progress)
      if (next !== progress) update(next)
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
      set({ battle: createBattle(setup.party, node.enemies, setup.deck, p.oblivion, Date.now() >>> 0,
        setup.weapons, p.promotions, setup.balance) })
    },
    abandonBattle: () => set({ battle: null }),
    openAdminStory: nodeId => {
      const { account, battle, save } = get()
      if (account !== adminAccountId || battle?.result === 'playing' || !save.progress ||
          !Object.hasOwn(story, nodeId) ||
          (story[nodeId].type !== 'battle' && !chapterStarts.some(start => start === nodeId))) return
      set({ battle: null })
      update(goTo(save.progress, nodeId))
    },
    play: (index, target) => {
      const battle = get().battle
      if (battle?.result === 'playing') resolve(playCard(battle, index, target))
    },
    endTurn: () => {
      const battle = get().battle
      if (battle?.result === 'playing') resolve(beginEnemyTurn(battle))
    },
    advanceEnemy: () => {
      const battle = get().battle
      if (battle?.result === 'playing' && battle.enemyTurn) resolve(advanceEnemyTurn(battle))
    },
    summon: (banner, count) => {
      const { save, battle } = get()
      if (!save.progress || battle?.result === 'playing') return
      const outcome = summon(save.progress, banner, count)
      if (!outcome) return
      update(get().account === adminAccountId ? { ...outcome.progress, wallet: save.progress.wallet } : outcome.progress)
      return outcome.results
    },
    claimEvent: id => {
      const { progress } = get().save
      if (!progress) return
      const next = claimEvent(progress, id)
      if (next !== progress) update(next)
    },
    claimAchievement: id => {
      const { progress } = get().save
      if (!progress) return
      const next = claimAchievement(progress, id)
      if (next !== progress) update(next)
    },
    claimWelcomeMail: () => {
      const { save } = get()
      const next = claimWelcomeMail(save)
      if (next !== save) persist(next)
    },
    claim: () => {
      const p = get().save.progress
      if (!p) return
      const node = story[p.nodeId]
      if (node.type !== 'reward') return
      update(goTo(p, node.next))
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
    saveFormation: slots => {
      const { save, battle } = get()
      if (!save.progress || battle?.result === 'playing') return false
      const progress = setFormation(save.progress, slots)
      if (progress === save.progress) return false
      update(progress)
      return true
    },
    equipWeapon: (owner, equipped) => {
      const { save, battle } = get()
      if (!save.progress || battle?.result === 'playing') return
      const next = setWeaponEquipped(save.progress, owner, equipped)
      if (next !== save.progress) update(next)
    },
    promote: id => {
      const { account, save, battle } = get()
      if (!account || !save.progress || battle?.result === 'playing') return
      const next = promoteHero(save.progress, id, account === adminAccountId)
      if (next !== save.progress) update(next)
    },
  }
})
