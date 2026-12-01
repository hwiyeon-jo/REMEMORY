import { rosterIds } from './roster'

type SkillSoundId = `skill_${(typeof rosterIds)[number]}_${(typeof cardAudioSlots)[number]}`
export const cardAudioSlots = ['attack', 'defense', 'skill1', 'skill2', 'skill3'] as const
const skillSounds = rosterIds.flatMap(owner => cardAudioSlots.map(slot =>
  ('skill_' + owner + '_' + slot) as SkillSoundId,
))

declare const __LICENSED_AUDIO_FILES__: string[]

export const soundGroups = {
  ambience: ['intro_bell', 'title_reveal', 'dimension_rift', 'story_door', 'story_page', 'story_bell'],
  ui: ['start_click', 'ui_hover', 'ui_click', 'menu_open', 'menu_close'],
  gacha: ['gacha_start', 'gacha_portal', 'gacha_card_flip', 'gacha_r', 'gacha_sr', 'gacha_ssr', 'gacha_pickup', 'gacha_duplicate'],
  character: ['character_select', 'party_assign', 'level_up'],
  equipment: ['equipment_equip', 'equipment_unequip', 'equipment_upgrade', 'upgrade_success', 'weapon_obtain'],
  battle: ['card_draw', 'card_select', 'card_play', 'turn_start', 'attack_hit', 'shield_cast', 'heal_cast', 'bleed_apply', 'oblivion_rise', 'ultimate_cast', 'ultimate_watch_tick', 'ultimate_chorus', 'ultimate_execution_brass', 'battle_win', 'battle_lose', ...skillSounds],
  bgm: ['title', 'home', 'management', 'summon', 'story', 'story_fog', 'story_vault', 'story_dawn', 'battle', 'boss', 'ending'],
} as const

export type MusicId = (typeof soundGroups.bgm)[number]
export type SoundId = (typeof soundGroups)[Exclude<keyof typeof soundGroups, 'bgm'>][number]
export interface AudioAsset { url: string; gain: number; cooldown: number }
const gain: Partial<Record<SoundId, number>> = {
  ui_hover: .14, ui_click: .86, menu_open: .22, menu_close: .22, start_click: .4, intro_bell: .35, dimension_rift: .74,
  story_door: .17, story_page: .15, story_bell: .21,
  attack_hit: .32, shield_cast: .29, heal_cast: .27, bleed_apply: .19, oblivion_rise: .17,
  turn_start: .17, card_play: .19, ultimate_cast: .32, battle_win: .39, battle_lose: .32,
  gacha_ssr: .68, gacha_r: .34, gacha_sr: .46, gacha_card_flip: .37, card_select: .36, ultimate_watch_tick: .38, ultimate_chorus: .52, ultimate_execution_brass: .55,
}
const licensed = typeof __LICENSED_AUDIO_FILES__ === 'undefined' ? [] : __LICENSED_AUDIO_FILES__

function asset(group: string, id: string, volume: number, cooldown: number): AudioAsset | undefined {
  const file = licensed.find(file => file.slice(0, file.lastIndexOf('.')) === group + '/' + id)
  return file ? { url: import.meta.env.BASE_URL + 'assets/audio/' + file, gain: volume, cooldown } : undefined
}

export const soundAssets: Partial<Record<SoundId, AudioAsset>> = {}
for (const group of ['ambience', 'ui', 'gacha', 'character', 'equipment', 'battle'] as const) {
  for (const id of soundGroups[group]) soundAssets[id] = asset(group, id, gain[id] ?? (id.startsWith('skill_') ? (id.endsWith('_skill3') ? .58 : .48) : .56), id === 'ui_click' ? 110 : id === 'card_draw' ? 0 : 85)
}
const musicFiles: Partial<Record<MusicId, MusicId>> = { management: 'home', story_vault: 'summon', story_dawn: 'ending' }
const musicGain: Partial<Record<MusicId, number>> = {
  title: .48, boss: .58, story: .53, story_fog: .46, story_vault: .61, story_dawn: .62, ending: .62,
}
export function registeredSkillSound(animationId: string) {
  const id = ('skill_' + animationId) as SkillSoundId
  return soundAssets[id] ? id : undefined
}

export const musicAssets = Object.fromEntries(soundGroups.bgm.map(id => [
  id, asset('bgm', musicFiles[id] ?? id, musicGain[id] ?? .72, 0),
])) as Record<MusicId, AudioAsset | undefined>
