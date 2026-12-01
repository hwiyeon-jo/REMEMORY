import { inBetweenAssetEntries } from './actionInBetweens'
import { illustratedBossIds, bossActionPoses } from './bossUltimates'
import { cinematicSequences, illustratedHeroIds, illustratedHeroShots, illustratedOutfitIds } from './ultimateDirection'
import { newOutfitOwners, outfitOwners } from './outfits'
import { cards, slots } from './cards'
import { rosterIds } from './roster'
import enemyArt from './enemy-art.json'

const enemyArtByOpponent: Readonly<Record<string, string>> = enemyArt.opponents
export const enemyArtId = (opponent: string) => enemyArtByOpponent[opponent]

const bossCinematicIds = ['mercy', 'screamCollector', 'abyssKeeper', 'remains', 'apostle', 'core']

export const assets: Record<string, string> = {
  ...Object.fromEntries(outfitOwners.map(id => [
    'outfit_' + id + '_roster', 'costumes/' + (id === 'ian' ? 'ian-watchkeeper' : id) + '-roster.webp',
  ])),
  ...Object.fromEntries(newOutfitOwners.flatMap(id => [
    ['outfit_' + id, 'costumes/' + id + '.webp'],
    ['outfit_' + id + '_thumb', 'costumes/' + id + '-thumb.webp'],
    ['outfit_sprite_' + id, 'characters/' + id + '/outfit/sprite.webp'],
  ])),
  ...Object.fromEntries(inBetweenAssetEntries),
  ...Object.fromEntries([...rosterIds.filter(id => id !== 'ian'), ...bossCinematicIds].map(id => [
    'cinematic_motif_' + id, 'battle/cinematic-motifs/' + id + '.webp',
  ])),
  ...Object.fromEntries(['watch', 'prepare', 'throw', 'close'].map(pose =>
    ['ian_action_' + pose, 'characters/ian/cinematics/thirteenth-choice/illustrated-' + pose + '.webp'])),
  ...Object.fromEntries(illustratedHeroIds.flatMap(id => illustratedHeroShots.map(pose =>
    [id + '_action_' + pose, 'characters/' + id + '/cinematic-action/illustrated-' + pose + '.webp']))),
  ...Object.fromEntries(illustratedOutfitIds.flatMap(id => illustratedHeroShots.map(pose =>
    ['outfit_' + id + '_action_' + pose, 'characters/' + id + '/outfit/cinematic-action/illustrated-' + pose + '.webp']))),
  ...Object.fromEntries(illustratedBossIds.flatMap(id => bossActionPoses.map(pose =>
    [id + '_action_' + pose, 'enemies/' + id + '/illustrated-' + pose + '.webp']))),
  story_chapter_0: 'backgrounds/story/prologue.webp',
  story_chapter_1: 'backgrounds/story/old-quarter.webp',
  story_chapter_2: 'backgrounds/story/printing-house.webp',
  story_chapter_3: 'backgrounds/story/memory-vault.webp',
  story_chapter_4: 'backgrounds/story/courthouse-square.webp',
  story_chapter_5: 'backgrounds/story/bell-tower.webp',
  ...Object.fromEntries(rosterIds.map(id => ['ultimate_emblem_' + id, 'battle/ultimate-emblems/' + id + '.png'])),
  mia_cinematic_crane_1: 'characters/mia/cinematics/thousand-promises/crane-1.png',
  mia_cinematic_crane_2: 'characters/mia/cinematics/thousand-promises/crane-2.png',
  ...Object.fromEntries(Object.values(cinematicSequences).flatMap(sequence =>
    sequence.poses.flatMap(({ asset }, index) => {
      const path = sequence.poseDirectory + '/' + String(index + 1).padStart(2, '0')
      return [[asset, path + '-hd.webp'], [asset + '_standard', path + '.png']]
    }))),
  ...Object.fromEntries(rosterIds.map(id => [
    'ultimate_background_' + id, 'battle/ultimate-backgrounds/' + id + '.webp',
  ])),
  ...Object.fromEntries(rosterIds.flatMap(id => slots.map(slot =>
    ['card_effect_' + id + '_' + slot, 'vfx/' + id + '/' + slot + '.webp']))),
  ...Object.fromEntries(rosterIds.flatMap(id => ['skill1', 'skill2'].map(slot =>
    ['card_skill_motif_' + id + '_' + slot, 'battle/skill-motifs/' + id + '-' + slot + '.webp']))),
  ...Object.fromEntries(rosterIds.flatMap(id => ['attack', 'skill1', 'skill2'].map(slot =>
    ['card_effect_battle_' + id + '_' + slot, 'vfx/' + id + '/' + slot + '-battle.webp']))),
  ...Object.fromEntries(bossCinematicIds.map(id =>
    ['boss_ultimate_' + id, 'enemies/' + id + '/ultimate-illustration.webp'])),
  ...Object.fromEntries(bossCinematicIds.flatMap(id =>
    ['ready', 'charge', 'strike', 'recover'].map(pose =>
      ['boss_action_' + id + '_' + pose, 'enemies/' + id + '/ultimate-' + pose + '.webp']))),
  ...Object.fromEntries(bossCinematicIds.map(id =>
    ['boss_ultimate_background_' + id, 'battle/boss-ultimate-backgrounds/' + id + '.webp'])),
  enemy_mother_display: 'enemies/choir/story-portrait.png',
  enemy_abel_display: 'enemies/core/story-portrait.png',
  ...Object.fromEntries(Object.entries(enemyArt.opponents).map(([opponent, id]) =>
    ['enemy_' + opponent, 'enemies/' + id + '/portrait.webp'])),
  ...Object.fromEntries(Object.keys(enemyArt.catalog).flatMap(id => [
    ['monster_portrait_' + id, 'enemies/' + id + '/portrait.webp'],
    ['monster_sprite_' + id, 'enemies/' + id + '/sprite-sheet.png'],
    ['monster_sprite_hd_' + id, 'enemies/' + id + '/sprite-sheet-hd.webp'],
    ['monster_detail_' + id, 'enemies/' + id + (id === 'choir' || id === 'core' ? '/story-portrait.png' : '/detail.webp')],
  ])),
  ...Object.fromEntries(rosterIds.map(id => [id + '_profile_sd', 'characters/profile-icons/' + id + '.webp'])),
  ...Object.fromEntries(rosterIds.map(id => [id + '_weapon', 'weapons/' + id + '.webp'])),
  ...Object.fromEntries(rosterIds.map(id => ['sprite_' + id, 'characters/' + id + '/sprite-sheet-alpha.png'])),
  ...Object.fromEntries(rosterIds.map(id => ['sprite_side_' + id, 'characters/' + id + '/sprite-sheet-side.png'])),
  ...Object.fromEntries(rosterIds.map(id => ['sprite_render_' + id, 'characters/' + id + '/render-3d/sprite-sheet.png'])),
  ...Object.fromEntries(rosterIds.flatMap(id => [1, 2, 3].map(slot =>
    ['vfx_' + id + '_skill' + slot, 'vfx/' + id + '/skill' + slot + '/sprite.png']))),
  weapon_frame_ECHO: 'weapons/frame-echo.webp',
  weapon_frame_REVERIE: 'weapons/frame-reverie.webp',
  weapon_frame_JUDGMENT: 'weapons/frame-judgment.webp',
  weapon_frame_DISTORTION: 'weapons/frame-distortion.webp',
  ...Object.fromEntries(cards.map(card => [card.assetId, 'cards/' + card.ownerId + '/' + card.slot + '.webp'])),
  motion_ian_attack: 'characters/ian/skills/attack.png',
  motion_ian_defense: 'characters/ian/skills/defense.png',
  motion_ian_skill1: 'characters/ian/skills/skill1.png',
  motion_ian_skill2: 'characters/ian/skills/skill2.png',
  motion_ian_skill3: 'characters/ian/skills/skill3.png',
  motion_sera_defense: 'characters/sera/skills/defense.png',
  motion_sera_skill1: 'characters/sera/skills/skill1.png',
  motion_sera_skill2: 'characters/sera/skills/skill2.png',
  motion_sera_skill3: 'characters/sera/skills/skill3.png',
  motion_kain_attack: 'characters/kain/skills/attack.png',
  motion_kain_skill1: 'characters/kain/skills/skill1.png',
  motion_kain_skill2: 'characters/kain/skills/skill2.png',
  motion_kain_skill3: 'characters/kain/skills/skill3.png',
  start_portal: 'start/portal-hd.webp',
  start_still: 'start/portal-still.png',
  victory_background: 'battle/victory-court.webp',
  currency_gold: 'ui/currency/gold.webp',
  currency_memory: 'ui/currency/memory.webp',
  lobby_ui_story: 'ui/lobby-story-transparent.webp',
  lobby_ui_characters: 'ui/lobby-characters.webp',
  lobby_ui_weapons: 'ui/lobby-weapons.webp',
  lobby_ui_draw: 'ui/lobby-draw.webp',
  draw_button_1: 'ui/draw-button-1.webp',
  draw_button_5: 'ui/draw-button-5.webp',
  event_welcome: 'ui/event-welcome.webp',
  event_prologue: 'ui/event-prologue.webp',
  event_chapter1: 'ui/event-chapter1.webp',
  event_chapter2: 'ui/event-chapter2-unified.webp',
  event_chapter3: 'ui/event-chapter3-unified.webp',
  event_chapter4: 'ui/event-chapter4-unified.webp',
  event_border: 'ui/event-border.webp',
  battle_detail: 'battle/detail',
  battle_party_defense: 'battle/party-defense.webp',
  summon_sealed: 'ui/summon-sealed.webp',
  summon_opened: 'ui/summon-opened.webp',
  battle_card_back: 'ui/battle-card-back.webp',
  ian_flying_memory_card: 'battle/ultimate-vfx/ian-flying-memory-card.webp',
  battle_background: 'ui/battle-stage.webp',
  ...Object.fromEntries(Array.from({ length: 6 }, (_, chapter) => [
    'battle_background_' + chapter, 'backgrounds/battle/chapter-' + chapter + '.webp',
  ])),
  battle_health_frame: 'ui/battle-health-frame.png',
  battle_hand_tray: 'ui/battle-hand-tray.webp',
  battle_deck_stand: 'ui/battle-deck-stand.webp',
  weapon_room_background: 'ui/weapon-room-bg.webp',
  draw_room_background: 'ui/summon-room-bg.webp',
  wardrobe_room_background: 'ui/wardrobe-room-bg.webp',
  event_scene_frame: 'ui/event-scene-frame.webp',
  event_reward_card: 'ui/event-reward-card.webp',
  pickup_noah: 'ui/pickup-noah.webp',
  pickup_noah_weapon: 'ui/pickup-noah-weapon.webp',
  pickup_erika: 'ui/pickup-erika.webp',
  pickup_erika_weapon: 'ui/pickup-erika-weapon.webp',
  lobby_ui_shop: 'ui/lobby-shop.webp',
  lobby_background: 'backgrounds/lobby.png',
  menu_background: 'backgrounds/ui-library.png',
  background_court: 'backgrounds/ui-library.png',
  menu_frame_panel: 'ui/menu-frame-panel.webp',
  menu_frame_party: 'ui/menu-frame-party.webp',
  menu_frame_equipment: 'ui/menu-frame-equipment.webp',
  roster_bg_ECHO: 'characters/roster-bg-judgment.webp',
  roster_bg_REVERIE: 'characters/roster-bg-echo.webp',
  roster_bg_JUDGMENT: 'characters/roster-bg-reverie.webp',
  roster_bg_DISTORTION: 'characters/roster-bg-distortion.webp',
  roster_frame_ECHO: 'characters/roster-frame-echo.webp',
  roster_frame_REVERIE: 'characters/roster-frame-reverie.webp',
  roster_frame_JUDGMENT: 'characters/roster-frame-judgment.webp',
  roster_frame_DISTORTION: 'characters/roster-frame-distortion.webp',
  ian_display: 'characters/ian2-display.webp',
  ...Object.fromEntries(Object.entries({ ian: 'ian-watchkeeper', noah: 'noah', lea: 'lea', mia: 'mia', sera: 'sera' })
    .flatMap(([id, file]) => [
      ['outfit_' + id, 'costumes/' + file + '.webp'],
      ['outfit_' + id + '_thumb', 'costumes/' + file + '-thumb.webp'],
      ['outfit_sprite_' + id, 'characters/' + id + '/outfit/sprite.webp'],
      ...['idle', 'prepare', 'strike', 'guard', 'cast'].flatMap(pose => {
        const asset = 'outfit_cinematic_' + id + '_' + pose
        const path = 'characters/' + id + '/outfit/' + pose
        return [[asset, path + '-hd.webp'], [asset + '_standard', path + '.webp']]
      }),
    ])),
  sera_display: 'characters/sera-uniform.webp',
  kain_display: 'characters/kain-uniform.webp',
  lucia_display: 'characters/lucia-uniform.webp',
  ian_thumb: 'characters/ian2-thumb.webp',
  sera_thumb: 'characters/sera-centered-thumb.webp',
  kain_thumb: 'characters/kain-centered-thumb.webp',
  lucia_thumb: 'characters/lucia-centered-thumb.webp',
  lea_display: 'characters/lea-refined.webp',
  lea_thumb: 'characters/lea-centered-thumb.webp',
  noah_display: 'characters/noah-refined.webp',
  noah_thumb: 'characters/noah-centered-thumb.webp',
  vera_display: 'characters/vera-refined.webp',
  vera_thumb: 'characters/vera-centered-thumb.webp',
  elise_display: 'characters/elise-refined.webp',
  elise_thumb: 'characters/elise-centered-thumb.webp',
  edwin_display: 'characters/edwin-refined.webp',
  edwin_thumb: 'characters/edwin-centered-thumb.webp',
  mia_display: 'characters/mia-refined.webp',
  mia_thumb: 'characters/mia-centered-thumb.webp',
  adel_display: 'characters/adel-refined.webp',
  adel_thumb: 'characters/adel-centered-thumb.webp',
  garen_display: 'characters/garen-refined.webp',
  garen_thumb: 'characters/garen-centered-thumb.webp',
  rivea_display: 'characters/rivea-refined.webp',
  rivea_thumb: 'characters/rivea-centered-thumb.webp',
  moira_display: 'characters/moira-refined.webp',
  moira_thumb: 'characters/moira-centered-thumb.webp',
  sion_display: 'characters/sion-refined.webp',
  sion_thumb: 'characters/sion-centered-thumb.webp',
  erika_display: 'characters/erika-refined.webp',
  erika_thumb: 'characters/erika-centered-thumb.webp',
  lea_portrait: 'characters/lea-refined.webp',
  adel_portrait: 'characters/adel-refined.webp',
  noah_portrait: 'characters/noah-refined.webp',
  vera_portrait: 'characters/vera-refined.webp',
  elise_portrait: 'characters/elise-refined.webp',
  edwin_portrait: 'characters/edwin-refined.webp',
  mia_portrait: 'characters/mia-refined.webp',
  garen_portrait: 'characters/garen-refined.webp',
  rivea_portrait: 'characters/rivea-refined.webp',
  moira_portrait: 'characters/moira-refined.webp',
  sion_portrait: 'characters/sion-refined.webp',
  erika_portrait: 'characters/erika-refined.webp',
  ian_profile: 'characters/ian2-profile.webp',
  ian_portrait: 'characters/ian2-display.webp',
  sera_portrait: 'characters/sera.png',
  kain_portrait: 'characters/kain.png',
  lucia_portrait: 'characters/lucia.png',
}

export function assetUrl(id: string) {
  const path = assets[id]
  return path ? import.meta.env.BASE_URL + 'assets/' + path : undefined
}
