import { storyHeroes } from '../data/roster'
import { opponents } from '../data/actors'
import { cardById } from '../data/cards'
import { firstNode, story } from '../data/story'
import type { Node } from '../data/story'

export function links(node: Node): string[] {
  if (node.type === 'choice') return node.options.map(option => option.next)
  if (node.type === 'ending') return []
  return [node.next]
}

export function validateStory(nodes = story, start = firstNode) {
  const errors: string[] = []
  const visited = new Set<string>()
  const active = new Set<string>()
  function visit(id: string) {
    if (active.has(id)) { errors.push('순환 경로: ' + id); return }
    if (visited.has(id)) return
    if (!Object.hasOwn(nodes, id)) { errors.push('노드 누락: ' + id); return }
    const node = nodes[id]
    visited.add(id)
    active.add(id)
    if (node.type === 'choice' && !node.options.length) errors.push(id + ': 빈 선택지')
    if (node.type === 'battle' && (!node.enemies.length || new Set(node.enemies).size !== node.enemies.length ||
        node.enemies.some(enemy => !Object.hasOwn(opponents, enemy)))) errors.push(id + ': 잘못된 적')
    if (node.type === 'battle' && node.guests?.some(id => !storyHeroes.includes(id))) errors.push(id + ': 잘못된 임시 동료')
    if (node.type === 'reward' && (!node.cards.length || node.cards.some(card => !Object.hasOwn(cardById, card)))) errors.push(id + ': 잘못된 보상')
    links(node).forEach(visit)
    active.delete(id)
  }
  visit(start)
  for (const id of Object.keys(nodes)) {
    if (!visited.has(id)) errors.push('도달 불가: ' + id)
  }
  return errors
}
