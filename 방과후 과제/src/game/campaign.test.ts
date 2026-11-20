import { expect, it } from 'vitest'
import { battleCard } from '../data/cards'
import { story } from '../data/story'
import { cardError, createBattle, endPlayerTurn, playCard } from './battle'
import { advance, defaults, editDeck, encounterSetup, goTo, isOwned, newProgress, parseSave, saveVersion } from './progress'
import type { Battle } from './types'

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

it('시작 덱과 실제 적 데이터로 프롤로그부터 챕터 2 예고까지 진행한다', () => {
  let progress = newProgress()
  const encounters: string[][] = []
  for (let step = 0; step < 40; step++) {
    const node = story[progress.nodeId]
    if (node.type === 'ending') break
    if (node.type === 'battle') {
      encounters.push(node.enemies)
      const setup = encounterSetup(progress, node)!
      if (node.finale) {
        expect(setup.party).toEqual(['ian', 'sera', 'kain', 'lucia'])
        expect(setup.party.every(id => isOwned(progress, id))).toBe(true)
      }
      const battle = winBattle(createBattle(setup.party, node.enemies, setup.deck, progress.oblivion, 333))
      progress = goTo({ ...progress, oblivion: battle.oblivion }, node.next)
    } else if (node.type === 'reward') {
      const reward = node.cards[0]
      progress = editDeck({ ...progress, collection: [...progress.collection, reward] }, reward, true)
      progress = goTo(progress, node.next)
    } else {
      progress = advance(progress, 0)
    }
    const save = { version: saveVersion, progress, settings: defaults }
    expect(parseSave(JSON.stringify(save))).toEqual(save)
  }
  expect(encounters).toEqual([['failure'], ['resident', 'patient'], ['eater'], ['mother']])
  expect(progress.nodeId).toBe('preview')
  expect(progress.flags).toMatchObject({ clearedPrologue: true, metLea: true, recruitedKain: true, metAdel: true, recruitedLucia: true, clearedChapterOne: true })
})
