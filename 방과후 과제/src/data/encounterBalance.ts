import { makeEnemy } from './actors'
import type { EnemyBalance } from './actors'
import { chapterBosses, story } from './story'
import type { Node } from './story'

type Encounter = Extract<Node, { type: 'battle' }>
const hpByChapter = [1, 1, 1.28, 1.7, 2.15, 2.7] as const
const attackByChapter = [1, .9, 1.06, 1.25, 1.5, 1.8] as const
export const bossMinimumMultiplier = 2.5
const storyHpMultiplier = 3

function stageScale(node: Encounter): EnemyBalance {
  const additionalActs = node.chapter ? (node.act ?? 1) - 1 : 0
  return {
    hpScale: hpByChapter[node.chapter] + additionalActs * .07,
    attackScale: attackByChapter[node.chapter] + additionalActs * .035,
  }
}

export function encounterBalance(node: Encounter): EnemyBalance {
  return { ...baseEncounterBalance(node), hpMultiplier: storyHpMultiplier }
}

function baseEncounterBalance(node: Encounter): EnemyBalance {
  const scale = stageScale(node)
  if (node !== story[chapterBosses[node.chapter]]) return scale

  // The prologue contains only a boss. Its reference represents a single tutorial-grade foe.
  let hp = node.chapter === 0 ? 20 : 0
  let attack = node.chapter === 0 ? 4 : 0
  for (const entry of Object.values(story)) {
    if (entry.type !== 'battle' || entry.chapter !== node.chapter || entry === node) continue
    for (const id of entry.enemies) {
      const opponent = makeEnemy(id, stageScale(entry))
      hp = Math.max(hp, opponent.maxHp)
      for (const action of opponent.actions) {
        if (action.type === 'attack') attack = Math.max(attack, action.amount)
      }
    }
  }
  return { ...scale, minHp: Math.ceil(hp * bossMinimumMultiplier), minAttack: Math.ceil(attack * bossMinimumMultiplier) }
}
