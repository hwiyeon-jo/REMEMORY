import { useEffect, useState } from 'react'
import { assetUrl } from '../data/assets'
import { useGame } from '../store'

export function Motion({ id }: { id: string }) {
  const reduced = useGame(state => state.save.settings.reducedMotion)
  const [frame, setFrame] = useState(0)
  const [failed, setFailed] = useState(false)
  const url = assetUrl('motion_' + id)
  const active = !reduced && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (!active || frame > 3) return
    const timer = window.setTimeout(() => setFrame(frame + 1), 170)
    return () => window.clearTimeout(timer)
  }, [active, frame])
  if (!active || frame > 3) return null
  return <span className={id.endsWith('_skill3') ? 'motion-effect ultimate-motion' : 'motion-effect'} aria-hidden="true">
    {url && !failed ? <img src={url} alt="" onError={() => setFailed(true)} style={{ left: (-100 * frame) + '%' }} /> : '✦'}
  </span>
}
