export type VfxCue = { at: number; impact: boolean }

export function cinematicVfxCues(poses: readonly { at: number }[], duration: number, impact: number): VfxCue[] {
  const validImpact = impact >= 0 && impact < duration
  const times = new Set(poses.map(pose => pose.at).filter(at => at >= 0 && at < duration))
  if (validImpact) {
    // The impact pulse can also serve as the nearest motion cue.
    for (const at of times) if (Math.abs(at - impact) <= 110) times.delete(at)
    times.add(impact)
  }
  return [...times].sort((left, right) => left - right)
    .map(at => ({ at, impact: validImpact && at === impact }))
}

type MotifMotion = 'orbit' | 'rise' | 'sweep' | 'fall'
const surrounding = [[32,70],[67,37],[25,44],[74,62],[49,71],[69,32],[30,57],[54,45]] as const
const rising = [[28,56],[71,45],[27,40],[69,34],[34,48],[28,46],[72,51],[63,29]] as const
const sweeping = [[24,65],[33,55],[41,42],[62,53],[76,63],[72,43],[62,30],[54,64]] as const
const descending = [[53,31],[31,40],[66,40],[48,48],[51,68],[72,62],[29,64],[49,73]] as const

type MotifProfile = {
  points: typeof surrounding | typeof rising | typeof sweeping | typeof descending
  x: number; y: number; motion: MotifMotion
}

function profile(motion: MotifMotion, points: MotifProfile['points'], x: number, y: number): MotifProfile {
  return { motion, points, x, y }
}

const profiles: Record<string, MotifProfile> = Object.fromEntries([
  ...['lea','noah','moira','sion','erika','screamCollector','abyssKeeper','remains','core'].map(id =>
    [id, profile('orbit', surrounding, 53, 52)]),
  ...['sera','elise','edwin','mia','rivea','mercy'].map(id =>
    [id, profile('rise', rising, 50, 70)]),
  ...['vera','kain','lucia'].map(id =>
    [id, profile('sweep', sweeping, 57, 49)]),
  ...['adel','garen','apostle'].map(id =>
    [id, profile('fall', descending, 52, 29)]),
])

export const cinematicVfxProfile = (subject: string) => profiles[subject] ?? profile('orbit', surrounding, 50, 60)

export const cinematicMotifAsset = (subject: string) => 'cinematic_motif_' + subject
