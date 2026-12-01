import { useState, type CSSProperties } from 'react'
import { CinematicVfxArt } from './CinematicVfxArt'
import { bossActionPoses, bossIllustratedTimeline, illustratedBossIds, type BossUltimate } from '../data/bossUltimates'
import { Visual } from './visuals'
import './boss-action-cinematic.css'

export function BossActionCinematic({ boss, art, chapter, name }: {
  boss: BossUltimate; art: string | undefined; chapter: number; name: string
}) {
  const [painted, setPainted] = useState(false)
  const illustrated = !!art && illustratedBossIds.includes(art)
  const timeline = illustrated && art ? bossIllustratedTimeline(art) : undefined
  return <section className="boss-action-cinematic" data-motif={boss.motif} data-art={art} data-illustrated={illustrated}
    aria-label={name + ' 필살기 시네마틱'} style={{
      '--boss-action-time': boss.actionMs + 'ms',
      '--boss-action-color': boss.color,
      '--boss-camera-x': boss.camera.x, '--boss-camera-y': boss.camera.y,
    } as CSSProperties}>
    <div className="boss-action-camera" aria-hidden="true">
      <Visual id={'battle_background_' + chapter} kind="boss-action-fallback" />
      <Visual id={'boss_ultimate_background_' + art} kind="boss-action-background" />
      <CinematicVfxArt subject={art} poses={(timeline ?? bossIllustratedTimeline(art ?? '')).map(({ at }) => ({
        at: Math.round(boss.actionMs * at / 1000),
      }))} impact={Math.round(boss.actionMs * .63)} duration={boss.actionMs} onReady={setPainted} />
      {!painted && <div className="boss-action-sigil" />}
      <div className="boss-action-actor">
        {timeline?.map(({ asset, at, fallback }, index) => {
          const end = timeline[index + 1]?.at ?? 1000
          return <div key={asset} className="boss-action-pose" data-frame={index}
            style={{
              '--frame-start': (boss.actionMs * at / 1000) + 'ms',
              '--frame-duration': (boss.actionMs * (end - at) / 1000) + 'ms',
            } as CSSProperties}>
            <Visual id={fallback ?? asset} preferredId={asset} kind="boss-action-art" />
          </div>
        }) ?? bossActionPoses.map(pose => <div key={pose} className="boss-action-pose" data-shot={pose}>
          <Visual id={'boss_action_' + art + '_' + pose} kind="boss-action-art" />
        </div>)}
      </div>
      {!painted && <div className="boss-action-release" />}
    </div>
  </section>
}
