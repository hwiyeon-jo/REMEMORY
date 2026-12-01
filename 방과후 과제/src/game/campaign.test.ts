import { expect, it } from 'vitest'
import { battleCard } from '../data/cards'
import { chapterBosses, chapterFlags, story } from '../data/story'
import { bossUltimates } from '../data/bossUltimates'
import enemyArt from '../data/enemy-art.json'
import { makeEnemy, opponents } from '../data/actors'
import { encounterBalance } from '../data/encounterBalance'
import { advanceEnemyTurn, beginEnemyTurn, cardError, createBattle, endPlayerTurn, enemyIntent, groupHealth, playCard } from './battle'
import { advance, defaults, encounterSetup, finishStoryBattle, goTo, isOwned, newProgress, parseSave, promoteHero, saveVersion, textOf } from './progress'
import type { Battle } from './types'

it('관리자 바로가기가 프롤로그부터 챕터 5까지 해당 챕터의 보스 조우를 가리킨다', () => {
  for (const [chapter, id] of Object.entries(chapterBosses)) {
    const node = story[id]
    expect(node).toMatchObject({ chapter: Number(chapter), type: 'battle' })
    expect(node.type === 'battle' && node.enemies.some(enemy => opponents[enemy].phaseTwo)).toBe(true)
  }
})

it('보스급 적은 자기 챕터의 보스전에서만 등장한다', () => {
  for (const [id, node] of Object.entries(story)) {
    if (node.type !== 'battle') continue
    const bosses = node.enemies.filter(enemy => opponents[enemy].phaseTwo)
    if (id === chapterBosses[node.chapter]) expect(bosses).toHaveLength(1)
    else expect(bosses).toEqual([])
  }
  const bossIds = Object.values(chapterBosses).flatMap(id => {
    const node = story[id]
    return node.type === 'battle' ? node.enemies.filter(enemy => opponents[enemy].phaseTwo) : []
  })
  expect(new Set(bossIds).size).toBe(bossIds.length)
})

it('엑셀에서 보스로 분류한 몬스터 외형을 각 챕터 보스전에만 배치한다', () => {
  const bossArt = ['mercy', 'screamCollector', 'abyssKeeper', 'remains', 'apostle', 'core']
  const encounterArt: Record<string, string> = enemyArt.opponents
  for (const [id, node] of Object.entries(story)) {
    if (node.type !== 'battle') continue
    const bosses = node.enemies.map(enemy => encounterArt[enemy]).filter(art => bossArt.includes(art))
    expect(bosses).toEqual(id === chapterBosses[node.chapter] ? [bossArt[node.chapter]] : [])
  }
})

it('보스 6종은 체력이 절반 이하인 페이즈에서만 필살기를 예고하고 공용 체력에 피해를 준다', () => {
  for (const id of Object.values(chapterBosses)) {
    const node = story[id]
    if (node.type !== 'battle') throw new Error(id)
    const [bossId] = node.enemies
    const battle = createBattle(['ian', 'sera'], [bossId], [], 0, 333)
    const enemy = battle.enemies[0]
    expect(bossUltimates[bossId]?.name).toBeTruthy()
    expect(enemy.actions.some(action => action.type === 'ultimate')).toBe(false)
    const index = enemy.phaseTwo!.findIndex(action => action.type === 'ultimate')
    expect(index).toBe(0)
    enemy.currentHp = Math.floor(enemy.maxHp / 2)
    enemy.turn = 7
    expect(enemyIntent(enemy, 0.51).intent.type).not.toBe('ultimate')
    expect(enemyIntent(enemy, 0.5).intent.type).toBe('ultimate')
    const result = advanceEnemyTurn(beginEnemyTurn(battle))
    expect(result.enemyTurn?.action).toMatchObject({ actor: bossId, type: 'ultimate' })
    expect(groupHealth(result.allies).hp).toBeLessThan(groupHealth(battle.allies).hp)
  }
})

it('모든 보스는 같은 챕터에서 가장 강한 일반 적의 HP와 공격 피해보다 최소 2.5배 강하다', () => {
  for (const id of Object.values(chapterBosses)) {
    const node = story[id]
    if (node.type !== 'battle') throw new Error(id)
    const boss = makeEnemy(node.enemies[0], encounterBalance(node))
    const normals = Object.values(story).flatMap(entry =>
      entry.type === 'battle' && entry !== node && entry.chapter === node.chapter
        ? entry.enemies.map(enemy => makeEnemy(enemy, encounterBalance(entry))) : [])
    const hp = Math.max(20, ...normals.map(enemy => enemy.maxHp))
    const attack = Math.max(4, ...normals.flatMap(enemy => enemy.actions.filter(action => action.type === 'attack').map(action => action.amount)))
    expect(boss.maxHp).toBeGreaterThanOrEqual(hp * 2.5)
    for (const action of [...boss.actions, ...(boss.phaseTwo ?? [])].filter(action => action.type === 'attack' || action.type === 'ultimate')) {
      expect(action.amount).toBeGreaterThanOrEqual(attack * 2.5)
    }
  }
})

function winBattle(battle: Battle) {
  for (let step = 0; step < 200 && battle.result === 'playing'; step++) {
    const index = battle.hand.findIndex((id, position) =>
      !cardError(battle, position) && battleCard(id)?.effects.some(effect => effect.type === 'DAMAGE'))
    if (index === -1) {
      battle = endPlayerTurn(battle)
      continue
    }
    battle = playCard(battle, index, { enemy: battle.enemies.find(enemy => enemy.isAlive)?.id })
  }
  expect(battle.result).toBe('victory')
  return battle
}

it('모든 스토리 조우에서 체력 배율 3을 적용하고 행동 패턴과 피해는 보존한다', () => {
  for (const node of Object.values(story)) {
    if (node.type !== 'battle') continue
    const balance = encounterBalance(node)
    for (const id of node.enemies) {
      const original = makeEnemy(id, { ...balance, hpMultiplier: 1 })
      const tougher = makeEnemy(id, balance)
      expect(tougher.maxHp).toBe(original.maxHp * 3)
      expect(tougher.currentHp).toBe(tougher.maxHp)
      expect(tougher.actions).toEqual(original.actions)
      expect(tougher.phaseTwo).toEqual(original.phaseTwo)
    }
  }
})

it.each([0, 1])('선택지 %i 경로에서 프롤로그부터 챕터 5 엔딩까지 전투와 저장을 진행한다', choice => {
  let progress = newProgress()
  const encounters: string[][] = []
  const encounterActs = Array.from({ length: chapterFlags.length }, () => [] as number[])
  for (let step = 0; step < Object.keys(story).length; step++) {
    const node = story[progress.nodeId]
    if (node.type === 'ending') break
    if (node.type === 'battle') {
      encounters.push(node.enemies)
      encounterActs[node.chapter].push(node.act ?? 0)
      const setup = encounterSetup(progress, node)!
      if (node.finale) {
        expect(setup.party).toEqual(['ian', 'sera', 'kain', 'lucia'])
        expect(setup.party.every(id => isOwned(progress, id))).toBe(true)
      }
      for (const hero of setup.party) {
        if ((progress.promotions[hero] ?? 0) < node.chapter) progress = promoteHero(progress, hero)
      }
      const battle = winBattle(createBattle(setup.party, node.enemies, setup.deck, progress.oblivion, 333,
        setup.weapons, progress.promotions, setup.balance))
      const collection = progress.collection
      progress = finishStoryBattle(progress, battle.oblivion)
      expect(progress.collection).toEqual(collection)
    } else if (node.type === 'reward') {
      progress = goTo(progress, node.next)
    } else {
      progress = advance(progress, choice)
    }
    const save = { version: saveVersion, progress, settings: defaults }
    expect(parseSave(JSON.stringify(save))).toEqual(save)
  }
  expect(encounters).toHaveLength(26)
  expect(encounterActs[0]).toEqual([0])
  expect(encounterActs.slice(1)).toEqual(Array.from({ length: 5 }, () => [1, 2, 3, 4, 5]))
  expect(encounters.at(-1)).toEqual(['abel'])
  expect(progress.clearedBattles).toHaveLength(26)
  expect(progress.nodeId).toBe('ending')
  expect(chapterFlags.every(flag => progress.flags[flag])).toBe(true)
  expect(textOf(progress)).toContain(choice === 0 ? '보관함' : '돌려받으러')
  expect(progress.flags).toMatchObject({ clearedPrologue: true, metLea: true, recruitedKain: true, metAdel: true, recruitedLucia: true, clearedChapterOne: true })
})
