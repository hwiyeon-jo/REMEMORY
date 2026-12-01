import type { CSSProperties } from 'react'
import { assetUrl } from '../data/assets'
import './ian-card-volley.css'

export function IanCardVolley({ outfit, count, release, impact }: {
  outfit: boolean; count: number; release: number; impact: number
}) {
  const side = outfit ? -1 : 1
  const projectile = assetUrl('ian_flying_memory_card')
  return <div className="ian-card-volley" data-direction={outfit ? 'left' : 'right'} aria-hidden="true"
    style={{ '--volley-impact': impact + 'ms' } as CSSProperties}>
    {Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2
      const distance = 1 + (index % 3) * .09
      const x = Math.cos(angle) * 18 * distance
      const y = Math.sin(angle) * 29 * distance
      const at = release + 38 + index * 44
      const fanX = 5.5 + (index % 4) * 2.45
      const fanY = -13 + index * 3.45
      const aim = Math.atan2(fanY, fanX * 1.65) * 180 / Math.PI * side
      return <i key={index} className="ian-volley-card" style={{
        '--throw-at': at + 'ms',
        '--throw-duration': Math.max(1, impact - at) + 'ms',
        '--fan-x': side * fanX + 'cqw',
        '--fan-y': fanY + 'cqh',
        '--orbit-x': 'calc(' + (side * (x + 5)) + 'cqw - var(--hand-x))',
        '--orbit-y': (y + 22) + 'cqh',
        '--gather-x': 'calc(' + side * 8 + 'cqw - var(--hand-x))',
        '--throw-aim': aim + 'deg',
        '--card-turn': aim * .55 + (index % 3 - 1) * 24 + 'deg',
        '--card-size': (.76 + (index % 4) * .1).toString(),
      } as CSSProperties}><img className="ian-volley-projectile" src={projectile} alt="" draggable={false} /></i>
    })}
  </div>
}
