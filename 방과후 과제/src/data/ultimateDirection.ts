import { withActionInBetweens, type ActionPose } from './actionInBetweens'
import type { SoundId } from './audio'
import illustratedActions from './illustratedActions.json'
import type { RosterId } from './roster'

// The workbook numbers frames at 30 FPS. These cues share the battle animation's clock.
export const ultimateDurationMs = 6000
export const frameTime = (frame: number) => Math.round(frame * 1000 / 30)

export const ultimateDirection = {
  ian:   { prop: 21, pose: 49, back: 79, impact: 108, after: 112, post: 151, color: '#db465e', mark: 'M-6 -11H6V11H-6Z M0 -6L3 0L0 6L-3 0Z', pattern: 'orbit', count: 13 },
  lea:   { prop: 25, pose: 56, back: 85, impact: 112, after: 115, post: 151, color: '#cf5375', mark: 'M-5 8C-11 4-3 0 0 4V-10L8 -6L0 -3M-9 -1H9', pattern: 'chorus', count: 9 },
  noah:  { prop: 22, pose: 56, back: 83, impact: 112, after: 115, post: 153, color: '#d9eaff', mark: 'M0 -11L8 -3L4 10L-7 6L-8 -3Z M0 -11L-2 0L5 2L4 10', pattern: 'mirror', count: 10 },
  vera:  { prop: 25, pose: 25, back: 59, impact: 112, after: 116, post: 151, color: '#df575f', mark: 'M-9 9L6 -10L10 -11L8 -5L-5 9 M-9 4L0 11', pattern: 'cleave', count: 11 },
  sera:  { prop: 25, pose: 57, back: 89, impact: 115, after: 119, post: 155, color: '#b3ebff', mark: 'M0 10C-12 2-9 -8 0 -11C9 -8 12 2 0 10Z M0 10V-3', pattern: 'bloom', count: 15 },
  elise: { prop: 31, pose: 63, back: 93, impact: 118, after: 122, post: 155, color: '#c2cbff', mark: 'M0 0C-15 -18-14 4-3 3C-12 9-1 15 0 0C15 -18 14 4 3 3C12 9 1 15 0 0', pattern: 'fall', count: 14 },
  edwin: { prop: 23, pose: 59, back: 89, impact: 116, after: 120, post: 155, color: '#aff0ed', mark: 'M-3 -10H3V-3H10V3H3V10H-3V3H-10V-3H-3Z', pattern: 'pulse', count: 12 },
  mia:   { prop: 25, pose: 56, back: 89, impact: 116, after: 119, post: 155, color: '#acf5e1', mark: 'M0 3L-13 -7L-5 5L1 10L4 -2L12 -8L5 -8L1 2L-5 0Z', pattern: 'wings', count: 32 },
  kain:  { prop: 26, pose: 59, back: 89, impact: 113, after: 117, post: 151, color: '#f4ae6b', mark: 'M-10 -2H4L10 0L4 2H-10Z M-5 -5V5', pattern: 'shot', count: 7 },
  adel:  { prop: 26, pose: 61, back: 89, impact: 116, after: 120, post: 155, color: '#f2d28d', mark: 'M0 -11V10M-8 10H8M-9 -6H9M-9 -6L-12 1H-6ZM9 -6L6 1H12Z', pattern: 'verdict', count: 10 },
  garen: { prop: 21, pose: 21, back: 58, impact: 116, after: 119, post: 155, color: '#d7b37c', mark: 'M-6 -12H5V1L0 8L-6 1Z M-10 8H10M0 8V13', pattern: 'fracture', count: 12 },
  rivea: { prop: 23, pose: 57, back: 87, impact: 116, after: 120, post: 155, color: '#dfc69c', mark: 'M-10 0A5 5 0 1 0 0 0A5 5 0 1 0-10 0M0 0A5 5 0 1 0 10 0A5 5 0 1 0 0 0', pattern: 'chains', count: 14 },
  lucia: { prop: 25, pose: 59, back: 89, impact: 116, after: 120, post: 155, color: '#c3a1f7', mark: 'M-7 -11H3L7 -6V11H-7ZM3 -11V-6H7 M-4 0H4M-4 4H4', pattern: 'rewrite', count: 13 },
  moira: { prop: 21, pose: 63, back: 89, impact: 116, after: 121, post: 155, color: '#ba7fe5', mark: 'M0 -11C2 -5 10 1 8 6C5 14-6 13-8 6C-10 1-2 -5 0 -11Z', pattern: 'vortex', count: 16 },
  sion:  { prop: 25, pose: 61, back: 91, impact: 116, after: 120, post: 155, color: '#a5c3ff', mark: 'M0 -8A8 8 0 1 0 .1 -8ZM0-5V0L5 3M-3-12H3', pattern: 'rewind', count: 12 },
  erika: { prop: 23, pose: 59, back: 89, impact: 116, after: 120, post: 155, color: '#dbb4ff', mark: 'M-10 -8Q0-12 10-8V1Q8 9 0 12Q-8 9-10 1Z M-7 -3L-2 -1M2-1L7-3', pattern: 'curtain', count: 13 },
} as const satisfies Record<RosterId, {
  prop: number; pose: number; back: number; impact: number; after: number; post: number
  color: string; mark: string; pattern: string; count: number
}>


export interface CinematicSequence {
  duration: number
  impact: number
  phases: readonly number[]
  poses: readonly { at: number; asset: string }[]
  theme: 'memory' | 'chorus' | 'mirror' | 'oath' | 'bloom' | 'lullaby' | 'suture' | 'cranes' | 'execution' | 'verdict' | 'greatsword' | 'confession' | 'rewrite' | 'grimoire' | 'timestop' | 'masquerade'
  poseDirectory: string
  returnTarget?: 'allies' | 'both'
  cardCount?: number
  sound?: SoundId
  musicScale?: number
  intensity: number
  tickAt?: readonly number[]
}

const ianActionPoses = [
  { at: 0, asset: 'ian_action_watch', fallback: 'ian_cinematic_pose_1' },
  { at: 930, asset: 'ian_action_prepare', fallback: 'ian_cinematic_pose_5' },
  { at: 2270, asset: 'ian_action_throw', fallback: 'ian_cinematic_pose_10' },
  { at: 4440, asset: 'ian_action_close', fallback: 'ian_cinematic_pose_15' },
] as const

export const cinematicSequences: Partial<Record<RosterId, CinematicSequence>> = {
  ian: {
    duration: 6000,
    impact: 3930,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'memory',
    poseDirectory: 'characters/ian/cinematics/thirteenth-choice',
    cardCount: ultimateDirection.ian.count,
    intensity: .88,
    tickAt: [4890, 5270, 5650],
    poses: [0, 550, 800, 1120, 1430, 1700, 2000, 2180, 2420, 2740, 3220, 3590, 3930, 4530, 4800, 5240]
      .map((at, index) => ({ at, asset: 'ian_cinematic_pose_' + (index + 1) })),
  },
  lea: {
    duration: 6000,
    impact: 3910,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'chorus',
    poseDirectory: 'characters/lea/cinematics/choir-of-the-dead',
    intensity: .79,
    sound: 'ultimate_chorus',
    musicScale: .44,
    poses: [0, 660, 1040, 1460, 1930, 2250, 2600, 3040, 3520, 3910, 4710, 5460]
      .map((at, index) => ({ at, asset: 'lea_cinematic_pose_' + (index + 1) })),
  },
  noah: {
    duration: 6000,
    impact: 4060,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'mirror',
    poseDirectory: 'characters/noah/cinematics/reflected-death',
    intensity: .83,
    poses: [0, 420, 810, 1110, 1390, 1690, 2010, 2240, 2480, 2770, 3090, 3490, 4060, 4480, 4850, 5490]
      .map((at, index) => ({ at, asset: 'noah_cinematic_pose_' + (index + 1) })),
  },
  vera: {
    duration: 6000,
    impact: 3850,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'oath',
    poseDirectory: 'characters/vera/cinematics/forgotten-oath',
    intensity: .87,
    poses: [0, 560, 955, 1230, 1560, 1950, 2250, 2390, 2470, 2580, 2740, 3120, 3850, 4160, 4530, 4790, 5210, 5650]
      .map((at, index) => ({ at, asset: 'vera_cinematic_pose_' + (index + 1) })),
  },
  sera: {
    duration: 6000,
    impact: 3950,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'bloom',
    returnTarget: 'allies',
    poseDirectory: 'characters/sera/cinematics/unbroken-promise',
    intensity: .77,
    poses: [0, 630, 1060, 1320, 1560, 1840, 2210, 2700, 3270, 3840, 4480, 5200]
      .map((at, index) => ({ at, asset: 'sera_cinematic_pose_' + (index + 1) })),
  },
  elise: {
    duration: 6000,
    impact: 4130,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'lullaby',
    poseDirectory: 'characters/elise/cinematics/eternal-lullaby',
    intensity: .65,
    poses: [0, 650, 1010, 1340, 1730, 2080, 2470, 2890, 3470, 4140, 4790, 5380]
      .map((at, index) => ({ at, asset: 'elise_cinematic_pose_' + (index + 1) })),
  },
  edwin: {
    duration: 6000,
    impact: 3930,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'suture',
    returnTarget: 'allies',
    poseDirectory: 'characters/edwin/cinematics/painless-salvation',
    intensity: .78,
    poses: [0, 620, 940, 1320, 1710, 2100, 2500, 2930, 3410, 3910, 4600, 5340]
      .map((at, index) => ({ at, asset: 'edwin_cinematic_pose_' + (index + 1) })),
  },
  mia: {
    duration: 6000,
    impact: 3970,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'cranes',
    returnTarget: 'allies',
    poseDirectory: 'characters/mia/cinematics/thousand-promises',
    intensity: .83,
    poses: [0, 570, 890, 1240, 1610, 1940, 2240, 2570, 2980, 3400, 3960, 4440, 4900, 5480]
      .map((at, index) => ({ at, asset: 'mia_cinematic_pose_' + (index + 1) })),
  },
  kain: {
    duration: 6000,
    impact: 3820,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'execution',
    sound: 'ultimate_execution_brass',
    poseDirectory: 'characters/kain/cinematics/final-execution',
    intensity: .85,
    poses: [0, 560, 850, 1150, 1450, 1730, 1930, 2040, 2150, 2320, 3530, 4250, 4860, 5520]
      .map((at, index) => ({ at, asset: 'kain_cinematic_pose_' + (index + 1) })),
  },
  adel: {
    duration: 6000,
    impact: 3890,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'verdict',
    poseDirectory: 'characters/adel/cinematics/final-verdict',
    intensity: .83,
    poses: [0, 660, 990, 1290, 1680, 2020, 2340, 2710, 3420, 3890, 4730, 5410]
      .map((at, index) => ({ at, asset: 'adel_cinematic_pose_' + (index + 1) })),
  },
  garen: {
    duration: 6000,
    impact: 3730,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'greatsword',
    poseDirectory: 'characters/garen/cinematics/execution-of-the-end',
    intensity: .86,
    poses: [0, 460, 820, 1150, 1510, 1790, 2030, 2250, 2450, 2680, 3040, 3320, 3540, 3730, 3960, 4160, 4490, 4860, 5250, 5630]
      .map((at, index) => ({ at, asset: 'garen_cinematic_pose_' + (index + 1) })),
  },
  rivea: {
    duration: 6000,
    impact: 3900,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'confession',
    returnTarget: 'both',
    poseDirectory: 'characters/rivea/cinematics/chains-of-confession',
    intensity: .84,
    poses: [0, 520, 880, 1160, 1480, 1750, 2070, 2310, 2610, 2940, 3310, 3670, 3900, 4410, 4880, 5500]
      .map((at, index) => ({ at, asset: 'rivea_cinematic_pose_' + (index + 1) })),
  },
  lucia: {
    duration: 6000,
    impact: 4020,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'rewrite',
    poseDirectory: 'characters/lucia/cinematics/annotation-of-the-world',
    intensity: .84,
    poses: [0, 570, 870, 1130, 1480, 1840, 2110, 2460, 2800, 3190, 3650, 4020, 4850, 5470]
      .map((at, index) => ({ at, asset: 'lucia_cinematic_pose_' + (index + 1) })),
  },
  moira: {
    duration: 6000,
    impact: 4010,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'grimoire',
    poseDirectory: 'characters/moira/cinematics/liberation-of-the-grimoire',
    intensity: .88,
    poses: [0, 620, 910, 1220, 1540, 1830, 2110, 2450, 2810, 3180, 3710, 4010, 4800, 5460]
      .map((at, index) => ({ at, asset: 'moira_cinematic_pose_' + (index + 1) })),
  },
  sion: {
    duration: 6000,
    impact: 3910,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'timestop',
    poseDirectory: 'characters/sion/cinematics/the-erased-second',
    intensity: .81,
    poses: [0, 610, 920, 1480, 2040, 2320, 2590, 2870, 3140, 3500, 3910, 4370, 4860, 5480]
      .map((at, index) => ({ at, asset: 'sion_cinematic_pose_' + (index + 1) })),
  },
  erika: {
    duration: 6000,
    impact: 3980,
    phases: [0, 800, 2000, 3500, 4800],
    theme: 'masquerade',
    poseDirectory: 'characters/erika/cinematics/the-final-acts-lie',
    intensity: .86,
    poses: [0, 510, 860, 1100, 1380, 1670, 1980, 2220, 2500, 2800, 3180, 3540, 3980, 4500, 4950, 5480]
      .map((at, index) => ({ at, asset: 'erika_cinematic_pose_' + (index + 1) })),
  },
}

export const illustratedHeroIds = illustratedActions.heroes as RosterId[]
export const illustratedHeroShots = ['ready', 'charge', 'strike', 'recover'] as const

const actionCues: Partial<Record<RosterId, readonly [charge: number, strike: number, recover: number]>> = {
  vera: [930, 2480, 4650],
  kain: [1020, 2160, 4310],
  garen: [1030, 2990, 4640],
  sion: [1180, 3450, 4760],
  erika: [970, 3000, 4710],
}

function actionTimeline(id: RosterId, assetPrefix: string) {
  const sequence = cinematicSequences[id]
  if (!sequence) return undefined
  const times = id === 'ian' ? ianActionPoses.map(pose => pose.at)
    : [0, ...(actionCues[id] ?? [1020, 2490, 4620])]
  const poses = illustratedHeroShots.map((shot, index) => {
    const at = times[index]
    return {
      at,
      asset: assetPrefix + shot,
      fallback: sequence.poses.filter(frame => frame.at <= at).at(-1)?.asset,
    }
  })
  return withActionInBetweens(assetPrefix.startsWith('outfit_') ? 'skin_' + id : id, poses, sequence.duration)
}

type ActionTimelines = Partial<Record<RosterId, readonly ActionPose[]>>

export const illustratedHeroPoses: ActionTimelines = {
  ...Object.fromEntries(illustratedHeroIds.map(id => [id, actionTimeline(id, id + '_action_')])),
  ian: withActionInBetweens('ian', ianActionPoses, cinematicSequences.ian!.duration),
}
export const illustratedOutfitIds = illustratedActions.outfits as RosterId[]
export const illustratedOutfitPoses: ActionTimelines = Object.fromEntries(
  illustratedOutfitIds.map(id => [id, actionTimeline(id, 'outfit_' + id + '_action_')]),
)
