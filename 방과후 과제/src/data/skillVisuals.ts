import type { RosterId } from './roster'

type SkillShape = 'slash' | 'seal' | 'shards' | 'wave' | 'sigil'
type SkillCue = readonly [shape: SkillShape, glyph: string]

const cues: Record<RosterId, { color: string; skills: readonly [SkillCue, SkillCue, SkillCue] }> = {
  ian: { color: '#89ceff', skills: [['shards', '◇'], ['wave', '◈'], ['seal', 'ⅩⅢ']] },
  lea: { color: '#f08cb5', skills: [['slash', '♪'], ['wave', '♫'], ['seal', '♬']] },
  noah: { color: '#a4efff', skills: [['shards', '⋄'], ['seal', '◬'], ['shards', '◈']] },
  vera: { color: '#df746e', skills: [['slash', '╱'], ['sigil', '✧'], ['wave', '✦']] },
  sera: { color: '#f2d99f', skills: [['wave', '✧'], ['seal', '☾'], ['sigil', '✦']] },
  elise: { color: '#98a9f3', skills: [['sigil', '☽'], ['shards', '✧'], ['wave', '☾']] },
  edwin: { color: '#81e5b9', skills: [['seal', '+'], ['shards', '✧'], ['sigil', '✚']] },
  mia: { color: '#f3ddbd', skills: [['seal', '◇'], ['shards', '♦'], ['wave', '❖']] },
  kain: { color: '#f2926c', skills: [['slash', '✦'], ['seal', '⊕'], ['shards', '✷']] },
  adel: { color: '#e5c17b', skills: [['sigil', '⚖'], ['seal', '✧'], ['slash', '✶']] },
  garen: { color: '#f2997f', skills: [['slash', '⟋'], ['seal', '□'], ['slash', '✴']] },
  rivea: { color: '#dc9dae', skills: [['wave', '∞'], ['seal', '⛓'], ['sigil', '∞']] },
  lucia: { color: '#aa98f2', skills: [['sigil', '¶'], ['shards', '◇'], ['seal', '§']] },
  moira: { color: '#c4a5eb', skills: [['slash', '✦'], ['sigil', '§'], ['wave', '✴']] },
  sion: { color: '#93ddda', skills: [['wave', '⌁'], ['seal', '◷'], ['sigil', '◴']] },
  erika: { color: '#ea95e1', skills: [['shards', '♦'], ['seal', '♠'], ['wave', '♣']] },
}

export function skillVisual(id: string) {
  const match = /^([a-z]+)_skill([123])$/.exec(id)
  if (!match || !Object.hasOwn(cues, match[1])) return
  const cue = cues[match[1] as RosterId]
  const [shape, glyph] = cue.skills[Number(match[2]) - 1]
  return { color: cue.color, shape, glyph, ultimate: match[2] === '3' }
}

const projectiles: Partial<Record<string, string>> = {
  ian_skill1: 'card', ian_skill3: 'card',
  lea_skill1: 'note', noah_skill1: 'shard', noah_skill3: 'shard',
  mia_skill1: 'crane', mia_skill3: 'crane',
  kain_skill1: 'shot', kain_skill2: 'shot', kain_skill3: 'shot',
  rivea_skill1: 'chain', lucia_skill2: 'ink', moira_skill1: 'ink',
  sion_skill1: 'shard', erika_skill1: 'card',
}

export const skillProjectile = (id: string) => projectiles[id]
