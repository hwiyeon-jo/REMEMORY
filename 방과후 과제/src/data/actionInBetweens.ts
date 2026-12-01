import illustratedActions from './illustratedActions.json'

const subjects = new Set<string>(illustratedActions.inBetweens)
export const hasActionInBetweens = (id: string | undefined) => !!id && subjects.has(id)

export const inBetweenShots = ['ready-shift', 'charge-shift', 'follow-through', 'settle'] as const
export const inBetweenAsset = (id: string, index: number) => 'action_between_' + id + '_' + inBetweenShots[index]
export const inBetweenAssetEntries = [...subjects].flatMap(id =>
  inBetweenShots.map((shot, index) => [inBetweenAsset(id, index), 'battle/action-inbetweens/' + id + '/' + shot + '.webp']),
)

export type ActionPose = { at: number; asset: string; fallback?: string }

export function withActionInBetweens(id: string, poses: readonly ActionPose[], duration: number): readonly ActionPose[] {
  if (!hasActionInBetweens(id)) return poses
  return poses.flatMap((pose, index) => {
    const next = poses[index + 1]?.at ?? duration
    const fraction = index === 1 ? .6 : index === 2 ? .44 : .52
    return [pose, {
      at: Math.round(pose.at + (next - pose.at) * fraction),
      asset: inBetweenAsset(id, index),
      fallback: pose.asset,
    }]
  })
}
