import type { CSSProperties } from 'react'
import { assetUrl } from '../data/assets'
import { cinematicMotifAsset, cinematicVfxCues, cinematicVfxProfile } from './cinematicVfxCues'
import './cinematic-vfx-art.css'

export function CinematicVfxArt({ subject, poses, impact, duration, strikeAt, onReady }: {
  subject: string | undefined
  poses: readonly { at: number }[]
  impact: number
  duration: number
  strikeAt?: number
  onReady: (ready: boolean) => void
}) {
  const src = subject && assetUrl(cinematicMotifAsset(subject))
  if (!src || !subject) return null
  const profile = cinematicVfxProfile(subject)
  const focused = subject === 'kain' || subject === 'garen'
  const strike = focused ? strikeAt : undefined
  const cues = cinematicVfxCues(poses, duration, strike ?? impact)
  return <div className="cinematic-motif-layer" data-motion={profile.motion} aria-hidden="true" style={{
    '--motif-origin-x': profile.x + '%',
    '--motif-origin-y': profile.y + '%',
  } as CSSProperties}>
    <img className="cinematic-motif-source" src={src} alt="" onLoad={() => onReady(true)} onError={() => onReady(false)} />
    {cues.map(({ at, impact: finish }, index) => {
      const point = profile.points[index % profile.points.length]
      const settling = at > (strike ?? impact)
      const pieces = focused ? 1 : finish ? 9 : settling ? 2 : 3
      return Array.from({ length: pieces }, (_, piece) => {
        const lead = finish && piece === 0
        const angle = (piece - 1) * Math.PI * 2 / Math.max(1, pieces - 1) + index * .28
        const spreadX = Math.cos(angle)
        const spreadY = Math.sin(angle)
        const start = Math.max(0, at - (finish ? 0 : 64)) + Math.min(piece * (finish ? 43 : 85), Math.max(0, duration - at - 180))
        const x = finish ? (lead && focused ? 64 : 50 + spreadX * (lead ? 17 : 31))
          : point[0] + (piece === 0 ? 0 : spreadX * 12)
        const y = finish ? (lead && focused ? 55 : 53 + spreadY * (lead ? 13 : 31))
          : point[1] + (piece === 0 ? 0 : spreadY * 11)
        const flank = (piece + index) % 2 ? 1 : -1
        const flankStart = !lead && (profile.motion === 'rise' || profile.motion === 'orbit' || at === 0)
        const startX = flankStart ? (flank < 0 ? 'max(-21cqw, -30cqh)' : 'min(21cqw, 30cqh)') : '0cqw'
        const startY = profile.motion === 'rise' ? '-5cqh' : piece === 2 ? '11cqh' : '-7cqh'
        const fade = lead ? .98 : finish ? .87 : settling ? .49 : piece === 0 ? .92 : .66
        const size = lead ? (focused ? '2.45' : '1.72') : finish ? (focused ? '.55' : '1.04')
          : piece === 0 ? (.95 + (index % 3) * .13).toString() : (.59 + piece * .12).toString()
        return <span key={at + ':' + piece} className="cinematic-motif" data-impact={finish || undefined}
          data-lead={lead || undefined} data-focused={focused || undefined} data-ambient={focused && !finish || undefined} style={{
          '--motif-start-x': startX,
          '--motif-start-y': startY,
          '--motif-delay': start + 'ms',
          '--motif-time': Math.min(finish ? (focused ? 570 : 1260) : settling ? 620 : 990, duration - start) + 'ms',
          '--motif-x': x - profile.x + 'cqw',
          '--motif-y': y - profile.y + 'cqh',
          '--motif-turn': (profile.motion === 'sweep' || profile.motion === 'fall'
            ? (index % 3 - 1) * 8 + (piece % 3 - 1) * 10 : (index % 5 - 2) * 19 + piece * 18) + 'deg',
          '--motif-size': size,
          '--motif-opacity': fade.toString(),
          backgroundImage: focused && !finish ? undefined : 'url("' + src + '")',
        } as CSSProperties} />
      })
    })}
    {strike !== undefined && <span className="cinematic-motif-impact-light" style={{
      '--motif-impact-at': impact + 'ms',
    } as CSSProperties} />}
  </div>
}
