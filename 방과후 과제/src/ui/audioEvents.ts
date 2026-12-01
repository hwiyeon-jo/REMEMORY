import type { MusicId, SoundId } from '../data/audio'
import { cardById } from '../data/cards'
import { rosterIds } from '../data/roster'
import type { Node } from '../data/story'
import { playerLevel } from '../game/progress'
import type { Progress } from '../game/progress'
import type { SummonResult } from '../game/summon'
import type { Battle, Unit } from '../game/types'
import { cardEffectStartTime, cardImpactDelayMs } from './SkillVfx'

export const cardDrawIntervalMs = 68

export const sharedSkillSounds = new Set<SoundId>([
  'attack_hit', 'shield_cast', 'heal_cast', 'bleed_apply', 'oblivion_rise', 'ultimate_cast', 'card_play',
])

export function skillSoundCue(id: string, reduced: boolean): { id: SoundId; delay: number } | undefined {
  const card = cardById[id]
  if (!card?.ownerId || card.slot === 'curse') return
  const delay = card.slot === 'defense' ? cardEffectStartTime(id) + 105 : cardImpactDelayMs(id)
  return { id: `skill_${card.ownerId}_${card.slot}`, delay: reduced ? 0 : delay }
}

export function cardSoundDelay(id: string, sound: SoundId, reduced: boolean) {
  if (reduced || !cardById[id] || id === 'doubt') return 0
  switch (sound) {
    case 'attack_hit': case 'bleed_apply': return cardImpactDelayMs(id)
    case 'shield_cast': case 'heal_cast': return cardById[id].slot === 'defense' ? cardEffectStartTime(id) + 105 : cardImpactDelayMs(id)
    case 'ultimate_cast': return cardEffectStartTime(id) + 65
    case 'card_play': case 'oblivion_rise': return cardEffectStartTime(id)
    default: return 0
  }
}

const storyMusic: Record<Node['background'], MusicId> = {
  ward: 'story', street: 'story_fog', court: 'story_fog', bell: 'story_vault',
  press: 'story', vault: 'story_vault', stage: 'story_fog', dawn: 'story_dawn',
}
const storyAmbience: Record<Node['background'], SoundId> = {
  ward: 'story_door', street: 'story_door', court: 'story_page', bell: 'story_bell',
  press: 'story_page', vault: 'story_door', stage: 'story_page', dawn: 'story_bell',
}

export function storyLocationSound(node?: Node): SoundId | undefined {
  if (node?.type === 'dialogue' || node?.type === 'narration' || node?.type === 'choice') {
    return storyAmbience[node.background]
  }
}

export function musicForRoute(path: string, node?: Node, battle?: Battle | null): MusicId {
  if (path === '/draw') return 'summon'
  if (path === '/play') {
    if (node?.type === 'ending') return 'ending'
    if (node?.type === 'battle' && battle) return node.finale || battle.enemies.some(enemy => enemy.phaseTwo) ? 'boss' : 'battle'
    return node ? storyMusic[node.background] : 'story'
  }
  if (path === '/chapters') return 'story'
  if (['/characters', '/weapons', '/deck', '/profile', '/wardrobe', '/shop', '/settings'].includes(path)) return 'management'
  return path === '/' ? 'title' : 'home'
}

export function summonSounds(results: readonly SummonResult[], featured?: string, flip = true): SoundId[] {
  if (!results.length) return []
  const sounds: SoundId[] = flip ? ['gacha_card_flip'] : []
  const ssr = results.filter(result => result.rarity === 'SSR')
  sounds.push(ssr.length ? 'gacha_ssr' : results.some(result => result.rarity === 'SR') ? 'gacha_sr' : 'gacha_r')
  if (ssr.some(result => result.owner === featured)) sounds.push('gacha_pickup')
  if (ssr.some(result => result.kind === 'character' && result.duplicate)) sounds.push('gacha_duplicate')
  if (ssr.some(result => result.kind === 'weapon' && !result.duplicate)) sounds.push('weapon_obtain')
  return sounds
}

export function progressSounds(before: Progress | null, after: Progress | null): SoundId[] {
  if (!after || before === after) return []
  const sounds: SoundId[] = []
  if ((!before || before.summons.history === after.summons.history) &&
      rosterIds.some(id => !before?.summons.weapons[id] && after.summons.weapons[id])) sounds.push('weapon_obtain')
  if (!before) return sounds
  if (playerLevel(after) > playerLevel(before)) sounds.push('level_up')
  if (after.equippedWeapons.some(id => !before.equippedWeapons.includes(id))) sounds.push('equipment_equip')
  if (before.equippedWeapons.some(id => !after.equippedWeapons.includes(id))) sounds.push('equipment_unequip')
  return sounds
}

function changed(before: Unit[], after: Unit[], predicate: (before: Unit, after: Unit) => boolean) {
  return after.some(unit => {
    const previous = before.find(candidate => candidate.id === unit.id)
    return previous && predicate(previous, unit)
  })
}

export function battleSounds(before: Battle | null, after: Battle | null): SoundId[] {
  if (!after || before === after) return []
  const sounds: SoundId[] = []
  const newTurn = !before || before.turn !== after.turn
  if (newTurn && after.result === 'playing') sounds.push('turn_start')
  const played = !!before && after.motion && after.motion.serial !== before.motion?.serial
  // The play cue uses the same sample, followed by one cue per actual draw.
  const draws = after.cardsDrawn - (before?.cardsDrawn ?? 0)
  for (let i = 0; i < draws + Number(!!played); i++) sounds.push('card_draw')
  if (!before) return sounds
  const card = played && after.motion ? cardById[after.motion.animationId] : undefined
  if (card?.slot === 'skill3') sounds.push('ultimate_cast')
  const enemyAttack = after.enemyTurn?.action?.type === 'attack' || after.enemyTurn?.action?.type === 'ultimate'
  const allies = changed.bind(null, before.allies, after.allies)
  const enemies = changed.bind(null, before.enemies, after.enemies)
  const damage = (a: Unit, b: Unit) => b.currentHp < a.currentHp || b.shield < a.shield
  if (played && enemies(damage) || enemyAttack && allies(damage)) sounds.push('attack_hit')
  if (allies((a, b) => b.shield > a.shield) || enemies((a, b) => b.shield > a.shield)) sounds.push('shield_cast')
  if (allies((a, b) => b.currentHp > a.currentHp) || card?.effects.some(effect => effect.type === 'HEAL')) sounds.push('heal_cast')
  const bleeding = (a: Unit, b: Unit) => (b.statusEffects.bleed ?? 0) > (a.statusEffects.bleed ?? 0)
  if (enemies(bleeding) || allies(bleeding)) sounds.push('bleed_apply')
  if (after.oblivion > before.oblivion) sounds.push('oblivion_rise')
  if ((card?.slot === 'skill1' || card?.slot === 'skill2') && !sounds.some(sound =>
    sound !== 'card_draw' && sound !== 'turn_start')) sounds.push('card_play')
  if (after.result !== before.result && after.result !== 'playing') sounds.push(after.result === 'victory' ? 'battle_win' : 'battle_lose')
  return sounds
}
