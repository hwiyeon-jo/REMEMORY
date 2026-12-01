import { IanCardVolley } from './IanCardVolley'
import { CinematicVfxArt } from './CinematicVfxArt'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { assetUrl } from '../data/assets'
import { battleCard } from '../data/cards'
import { equippedPortraitAsset } from '../data/outfits'
import { useGame } from '../store'
import { roster, type RosterId } from '../data/roster'
import { gameAudio } from './audioManager'
import './ultimate-sequence.css'
import './ultimate-chorus.css'
import './ultimate-mirror.css'
import './ultimate-oath.css'
import './ultimate-bloom.css'
import './ultimate-lullaby.css'
import './ultimate-suture.css'
import './ultimate-detail.css'
import './ultimate-cranes.css'
import './ultimate-execution.css'
import './ultimate-verdict.css'
import './ultimate-greatsword.css'
import './ultimate-ground.css'
import './ultimate-confession.css'
import './ultimate-rewrite.css'
import './ultimate-grimoire.css'
import './ultimate-timestop.css'
import './ultimate-masquerade.css'
import './ultimate-emblems.css'
import { cinematicSequences, frameTime, illustratedHeroPoses, illustratedOutfitPoses, ultimateDirection, type CinematicSequence } from '../data/ultimateDirection'

export const ultimateHitstopMs = 85

const englishTitles = {
  ian: 'The Thirteenth Choice', lea: 'Choir of the Dead', noah: 'Reflected Death', vera: 'Forgotten Oath',
  sera: 'The Promise That Remains', elise: 'Eternal Lullaby', edwin: 'Painless Salvation', mia: 'A Thousand Promises',
  kain: 'Final Execution', adel: 'Final Verdict', garen: 'Execution of the End', rivea: 'Chains of Confession',
  lucia: 'Annotation of the World', moira: 'Liberation of the Grimoire', sion: 'The Erased Second', erika: 'The Final Act’s Lie',
} satisfies Record<RosterId, string>

// Portrait framing and camera weight are individually adjustable.
const direction = {
  ian: [53, 1.1], lea: [47, 1.05], noah: [51, .95], vera: [50, 1.25],
  sera: [48, .75], elise: [49, .84], edwin: [53, .78], mia: [50, .82],
  kain: [55, 1.2], adel: [47, 1.16], garen: [54, 1.35], rivea: [48, 1.08],
  lucia: [51, .96], moira: [53, 1.15], sion: [49, 1.04], erika: [46, 1.21],
} as const satisfies Record<RosterId, readonly [focus: number, impact: number]>

export function UltimateCinematic({ animationId, leadMs, onComplete }: { animationId: string; leadMs: number; onComplete?: () => void }) {
  const card = battleCard(animationId)
  const owner = card?.ownerId
  const outfits = useGame(store => store.save.settings.activeOutfits)
  const wearingOutfit = !!owner && !!outfits?.some(id => id === owner)
  const [failedPortrait, setFailedPortrait] = useState<string>()
  const [failedBackground, setFailedBackground] = useState(false)
  const sequence = owner ? cinematicSequences[owner] : undefined
  const [showSequence, setShowSequence] = useState(false)
  const [finished, setFinished] = useState(false)
  const completion = useRef(onComplete)
  useLayoutEffect(() => { completion.current = onComplete }, [onComplete])
  useLayoutEffect(() => {
    const intro = sequence ? window.setTimeout(() => setShowSequence(true), leadMs) : undefined
    const finish = window.setTimeout(() => {
      setFinished(true)
      if (sequence) completion.current?.()
    }, leadMs + (sequence?.duration ?? 0))
    return () => {
      window.clearTimeout(intro)
      window.clearTimeout(finish)
    }
  }, [leadMs, sequence])
  if (finished || !owner || card.slot !== 'skill3') return null
  const hero = roster[owner]
  const basePortrait = owner + '_display'
  const portrait = equippedPortraitAsset(basePortrait, outfits)
  const portraitAsset = failedPortrait === portrait ? basePortrait : portrait
  const cue = ultimateDirection[owner]
  const title = <div className="ultimate-cinematic-title">
    <span>{hero.name}</span><strong>{card.name}</strong><small lang="en">{englishTitles[owner]}</small>
  </div>
  if (sequence && showSequence) return <CinematicSequenceView sequence={sequence} owner={owner} outfit={wearingOutfit}
    label={hero.name + ' 필살기 ' + card.name} />
  const style = {
    '--cutin-length': leadMs + 'ms',
    '--cutin-focus': direction[owner][0] + '%',
    '--cutin-ink': cue.color,
    '--pose-at': frameTime(cue.pose) + 'ms',
    '--back-at': Math.min(frameTime(cue.back), leadMs - 190) + 'ms',
  } as CSSProperties
  return <section className="ultimate-cinematic" data-element={hero.element} data-hero={owner} data-pattern={cue.pattern} data-sequence-intro={!!sequence} style={style}
    aria-label={hero.name + ' 필살기 ' + card.name}>
    {!failedBackground && <div className="ultimate-cinematic-background" aria-hidden="true">
      <img className="ultimate-background-blur" src={assetUrl('ultimate_background_' + owner)}
        alt="" onError={() => setFailedBackground(true)} />
      <img className="ultimate-background-sharp" src={assetUrl('ultimate_background_' + owner)} alt="" />
    </div>}
    {failedPortrait !== basePortrait && <img className="ultimate-cinematic-portrait" src={assetUrl(portraitAsset)}
      alt="" onError={() => setFailedPortrait(portraitAsset)} />}
    {title}
  </section>
}


function SequencePose({ asset, owner, outfitAsset, fallback = asset }: {
  asset: string; owner: RosterId; outfitAsset?: string; fallback?: string
}) {
  const [failures, setFailures] = useState(0)
  const candidates = [
    ...(asset === fallback ? [] : [asset]),
    ...(asset.startsWith('action_between_') ? [fallback] : []),
    ...(outfitAsset ? [outfitAsset, outfitAsset + '_standard'] : []),
    fallback, fallback + '_standard', owner + '_display',
  ]
  const urls = [...new Set(candidates.map(assetUrl).filter(Boolean))]
  const source = urls[failures]
  if (!source) return <span className="sequence-pose-placeholder" />
  return <img key={source} src={source}
    className="sequence-pose" alt="" onError={() => setFailures(value => value + 1)} />
}

function CinematicSequenceView({ sequence, owner, label, outfit }: {
  sequence: CinematicSequence; owner: RosterId; label: string; outfit: boolean
}) {
  const illustrated = (outfit ? illustratedOutfitPoses : illustratedHeroPoses)[owner]
  const poses = illustrated ?? sequence.poses
  const ianRelease = owner === 'ian' ? illustrated?.find(pose => /_(throw|strike)$/.test(pose.asset)) : undefined
  const costumePoses = poses.map(({ at }) => {
    if (!outfit) return undefined
    const progress = at / sequence.duration
    const attack = owner === 'ian' || owner === 'noah'
    const pose = progress < .12 || progress > .91 ? 'idle'
      : progress < .38 ? 'prepare'
      : progress < .61 ? 'cast'
      : progress < .8 ? (attack ? 'strike' : 'cast') : 'guard'
    return 'outfit_cinematic_' + owner + '_' + pose
  })
  const [painted, setPainted] = useState(false)
  const [shot, setShot] = useState(0)
  const [phase, setPhase] = useState(0)
  const [impact, setImpact] = useState(false)
  useLayoutEffect(() => {
    const timers = [
      ...poses.slice(1).map(({ at }, index) => window.setTimeout(() => setShot(index + 1), at)),
      ...sequence.phases.slice(1).map((at, index) => window.setTimeout(() => setPhase(index + 1), at)),
      window.setTimeout(() => setImpact(true), sequence.impact),
      window.setTimeout(() => setImpact(false), sequence.impact + ultimateHitstopMs),
      ...(sequence.tickAt ?? []).map(at => window.setTimeout(() => gameAudio.play('ultimate_watch_tick'), at)),
    ]
    const restoreMusic = sequence.musicScale === undefined ? undefined : gameAudio.duckMusic(sequence.musicScale)
    const stopSound = sequence.sound && gameAudio.play(sequence.sound)
    return () => {
      timers.forEach(window.clearTimeout)
      restoreMusic?.()
      if (stopSound) stopSound()
    }
  }, [poses, sequence])
  return <section className="ultimate-cinematic ultimate-sequence" aria-label={label}
    data-hero={owner} data-illustrated={!!illustrated} data-outfit={outfit || undefined} data-theme={sequence.theme} data-phase={phase} data-impact={impact}
    style={{ '--cutin-length': sequence.duration + 'ms', '--cutin-ink': ultimateDirection[owner].color, '--sequence-strength': sequence.intensity } as CSSProperties}>
    <div className="sequence-camera" aria-hidden="true">
      <div className="sequence-backdrop" style={{ backgroundImage: `url(${assetUrl('ultimate_background_' + owner)})` }} />
      {owner !== 'ian' && <CinematicVfxArt subject={owner} poses={poses} impact={sequence.impact} duration={sequence.duration}
        strikeAt={illustrated?.find(pose => pose.asset.endsWith('_strike'))?.at} onReady={setPainted} />}
      {owner !== 'ian' && !painted && <>
        {sequence.theme === 'rewrite' && <RewriteLayers />}
        <img className="sequence-emblem" src={assetUrl('ultimate_emblem_' + owner)} alt="" />
        {sequence.theme === 'masquerade' && <MasqueradeStage />}
        {sequence.theme === 'timestop' && <TimestopEchoes poses={sequence.poses} />}
        {sequence.theme === 'mirror' && <MirrorSurfaces asset={costumePoses[shot] ?? poses[shot].asset} />}
        {sequence.theme === 'oath' && <div className="oath-ground" />}
        {sequence.theme === 'verdict' && <VerdictScales />}
        {sequence.theme === 'lullaby' && <div className="lullaby-moon" />}
        {sequence.theme === 'memory' && <div className="sequence-dial">
          {Array.from({ length: 12 }, (_, index) => <i key={index} style={{ rotate: index * 30 + 'deg' }} />)}
        </div>}
      </>}
      <div className="sequence-actor">
        {ianRelease && <IanCardVolley outfit={outfit} count={sequence.cardCount ?? 0}
          release={ianRelease.at} impact={sequence.impact} />}
        {sequence.theme === 'chorus' && <ChorusFloor />}
        {sequence.theme === 'confession' && <div className="confession-floor" />}
        {sequence.theme === 'bloom' && <div className="bloom-sanctuary-ring" />}
        {sequence.theme === 'suture' && <SutureSeal floor />}
        {sequence.theme === 'lullaby' && <div className="lullaby-water"><i /><i /></div>}
        {poses.map(({ asset, ...pose }, index) => <div key={asset} className="sequence-pose-frame" data-active={index === shot} data-previous={index === shot - 1}>
          <SequencePose asset={asset} owner={owner} outfitAsset={costumePoses[index]}
            fallback={'fallback' in pose && typeof pose.fallback === 'string' ? pose.fallback : undefined} />
        </div>)}
      </div>
      {owner !== 'ian' && !painted && <>
        {sequence.theme === 'chorus' && <ChorusWaves />}
        {sequence.theme === 'memory' && <MemoryEffects cardCount={ianRelease ? 0 : sequence.cardCount ?? 0} />}
        {sequence.theme === 'mirror' && <MirrorRays />}
        {sequence.theme === 'oath' && <OathStrike />}
        {sequence.theme === 'bloom' && <BloomEffects />}
        {sequence.theme === 'lullaby' && <LullabyEffects />}
        {sequence.theme === 'suture' && <SutureEffects />}
        {sequence.theme === 'cranes' && <CraneEffects />}
        {sequence.theme === 'execution' && <ExecutionEffects />}
        {sequence.theme === 'verdict' && <VerdictStrike />}
        {sequence.theme === 'greatsword' && <GreatswordEffects />}
        {sequence.theme === 'confession' && <ConfessionEffects />}
        {sequence.theme === 'rewrite' && <RewriteMarks />}
        {sequence.theme === 'grimoire' && <GrimoireEffects />}
        {sequence.theme === 'timestop' && <TimestopEffects />}
        {sequence.theme === 'masquerade' && <MasqueradeFinale />}
      </>}
    </div>
  </section>
}


function MemoryEffects({ cardCount }: { cardCount: number }) {
  return <>
      <div className="sequence-watch"><i /><b /></div>
      <div className="sequence-cards">
        {Array.from({ length: cardCount }, (_, index) => {
          const angle = index * Math.PI * 2 / cardCount
          return <i key={index} className="sequence-card" data-release={index === 0} style={{
            '--orbit-x': Math.cos(angle) * 28 + 'cqw',
            '--orbit-y': Math.sin(angle) * 32 + 'cqh',
            '--trap-x': Math.cos(angle + .36) * (index % 2 === 0 ? 43 : 33) + 'cqw',
            '--trap-y': Math.sin(angle + .36) * (index % 2 === 0 ? 43 : 31) + 'cqh',
            '--slant': index * 360 / cardCount + 18 + 'deg',
            '--card-ink': `url(${assetUrl('battle_card_back')})`,
            '--card-depth': .89 + Math.sin(angle) * .17,
            '--card-pitch': Math.cos(angle) * 25 + 'deg',
            '--card-twist': (index % 2 ? -1 : 1) * (27 + index % 4 * 9) + 'deg',
            zIndex: 20 + Math.round(Math.sin(angle) * 10),
          } as CSSProperties}><span className="sequence-card-face" /></i>
        })}
      </div>
      <div className="sequence-core" />
      <div className="sequence-ripple" />
      <div className="sequence-shards">
        {Array.from({ length: 19 }, (_, index) => {
          const angle = index * 2.399
          return <i key={index} style={{ '--shard-x': Math.cos(angle) * (18 + index % 4 * 8) + 'cqw',
            '--shard-y': Math.sin(angle) * (19 + index % 3 * 10) + 'cqh',
            '--shard-spin': index * 41 + 'deg', '--shard-size': (.65 + index % 5 * .24) } as CSSProperties} />
        })}
      </div>
      <div className="sequence-refraction" />
  </>
}

function ChorusFloor() {
  return <div className="chorus-floor">
    {Array.from({ length: 5 }, (_, index) => <i key={index}
      style={{ inset: index * 8 + '%' }} />)}
  </div>
}

function ChorusWaves() {
  return <div className="chorus-effects">
    <div className="chorus-staff">
      {Array.from({ length: 5 }, (_, index) => <i key={index} style={{ '--staff-line': index } as CSSProperties} />)}
    </div>
    <div className="chorus-notes">
      {Array.from({ length: 14 }, (_, index) => <i key={index} style={{
        left: 21 + index * 4.6 + '%', top: 44 + 14 * Math.sin(index * 1.71) + '%',
        '--note-drift': (index % 2 ? 1 : -1) * (7 + index % 4 * 4) + 'cqw',
        '--note-delay': 930 + index * 49 + 'ms',
      } as CSSProperties} />)}
    </div>
    {[1930, 2250, 2600, 3040, 3520].map((at, index) => <div key={at} className="chorus-ring"
      style={{ '--ring-at': at + 'ms', '--ring-tilt': (index - 2) * 7 + 'deg' } as CSSProperties} />)}
    <div className="chorus-final-wave" />
    <div className="chorus-refraction" />
  </div>
}


const mirrorPoints = [
  [13, 27, -16, 1.15], [25, 57, 13, .82], [34, 21, -11, .57],
  [66, 21, 9, .62], [75, 59, -12, .95], [88, 27, 13, 1.1],
  [44, 16, -8, .4], [56, 77, 12, .46], [15, 71, -11, .52], [89, 66, 9, .55],
] as const
const mirrorFocus = [50, 44] as const

function MirrorSurfaces({ asset }: { asset: string }) {
  return <div className="mirror-surfaces">
    <div className="mirror-entrance-seam" />
    {mirrorPoints.map(([x, y, tilt, scale], index) => <div key={index} className="mirror-pane" style={{
      left: x + '%', top: y + '%', '--mirror-tilt': tilt + 'deg', '--mirror-size': scale,
      '--mirror-drop': (index % 2 ? 1 : -1) * (6 + index % 3 * 3) + 'cqw',
    } as CSSProperties}>
      <img src={assetUrl(asset)} alt="" /><i />
    </div>)}
  </div>
}

function MirrorRays() {
  const rays = mirrorPoints.flatMap((point, index) => [
    [point, mirrorPoints[(index + 3) % mirrorPoints.length]],
    [point, mirrorPoints[(index + 6) % mirrorPoints.length]],
    [point, mirrorFocus],
  ] as const)
  return <div className="mirror-optics">
    {rays.map(([from, to], index) => <i key={index} className="mirror-ray" data-focus={to === mirrorFocus}
      style={{ left: from[0] + '%', top: from[1] + '%',
        '--ray-x': to[0] - from[0] + 'cqw', '--ray-y': to[1] - from[1] + 'cqh',
        '--ray-delay': (index % 10) * 46 + 'ms',
      } as CSSProperties} />)}
    <div className="mirror-focus" />
    {Array.from({ length: 24 }, (_, index) => {
      const origin = mirrorPoints[index % mirrorPoints.length]
      const angle = index * 2.399
      return <i key={index} className="mirror-debris" style={{ left: origin[0] + '%', top: origin[1] + '%',
        '--debris-x': Math.cos(angle) * (12 + index % 5 * 3) + 'cqw',
        '--debris-y': 12 + Math.abs(Math.sin(angle)) * (15 + index % 6 * 4) + 'cqh',
        '--debris-spin': 85 + index * 41 + 'deg',
      } as CSSProperties} />
    })}
  </div>
}


function OathStrike() {
  return <div className="oath-effects">
    <div className="oath-blade-charge" />
    <div className="oath-sweep"><i /><b /><em /></div>
    <div className="oath-aftershock"><i /></div>
    <div className="oath-fault" />
    <div className="oath-heat" />
    <div className="oath-dust-roll" />
    <div className="oath-shock-threads" />
    {Array.from({ length: 22 }, (_, index) => <i key={index} className="oath-ember" data-dust={index < 8} style={{
      '--ember-origin': (9 + index * 47 % 85) + '%',
      '--ember-drift': (12 + index * 13 % 29) + 'cqw',
      '--ember-rise': -(6 + index * 7 % 25) + 'cqh',
      '--ember-delay': (index < 8 ? 70 + index * 69 : 3780 + index % 7 * 62) + 'ms',
      '--ember-size': .65 + index % 5 * .25,
    } as CSSProperties} />)}
  </div>
}


function BloomEffects() {
  return <div className="bloom-effects">
    <div className="bloom-hand-light" />
    <div className="bloom-dome"><i /><i /><i /></div>
    <div className="bloom-flower">
      {Array.from({ length: 19 }, (_, index) => <i key={index} data-inner={index >= 12}
        style={{ '--petal-angle': (index < 12 ? index * 30 : (index - 12) * 360 / 7 + 18) + 'deg' } as CSSProperties}><b /></i>)}
      <span className="bloom-stamen" />
    </div>
    <div className="bloom-halo" /><div className="bloom-caustics" />
    {Array.from({ length: 26 }, (_, index) => <i key={index} className="bloom-petal" style={{
      '--petal-x': (index * 37 % 81 - 40) + 'cqw',
      '--petal-y': -(13 + index * 17 % 43) + 'cqh',
      '--petal-spin': index * 31 + 'deg',
      '--petal-delay': (760 + index % 13 * 110) + 'ms',
    } as CSSProperties} />)}
    <div className="bloom-healing-rain" />
  </div>
}


function LullabyEffects() {
  return <div className="lullaby-effects">
    <div className="lullaby-moonwave" /><div className="lullaby-rays" />
    <div className="lullaby-butterfly lullaby-guide"><i /><b /><span /></div>
    {Array.from({ length: 28 }, (_, index) => <div key={index} className="lullaby-butterfly" style={{
      '--flight-x': (index % 2 ? -1 : 1) * (10 + index * 17 % 41) + 'cqw',
      '--flight-y': -(12 + index * 19 % 53) + 'cqh',
      '--flight-turn': (index % 2 ? -1 : 1) * (14 + index % 4 * 10) + 'deg',
      '--flight-delay': 1940 + index * 21 + 'ms',
      '--flight-size': .45 + index % 6 * .12,
    } as CSSProperties}><i /><b /><span /></div>)}
    <div className="lullaby-stardust" />
  </div>
}


function SutureSeal({ floor = false }: { floor?: boolean }) {
  return <div className="suture-seal" data-floor={floor}>
    {Array.from({ length: 12 }, (_, index) => <i key={index}
      style={{ rotate: index * 30 + 'deg' }} />)}
  </div>
}

function SutureEffects() {
  return <div className="suture-effects">
    <div className="suture-wrist" />
    {Array.from({ length: 7 }, (_, index) => <i key={index} className="suture-column" style={{
      '--column-x': 18 + index * 64 / 6 + '%',
      '--column-delay': (index % 3) * 125 + 'ms',
      '--column-scale': .7 + index % 3 * .16,
    } as CSSProperties} />)}
    {Array.from({ length: 6 }, (_, index) => <i key={index} className="suture-thread" style={{
      '--thread-y': 38 + index * 7 + '%',
      '--thread-tilt': (index % 2 ? 1 : -1) * (8 + index * 3) + 'deg',
    } as CSSProperties} />)}
    <SutureSeal />
    <div className="suture-rain" />
    {Array.from({ length: 21 }, (_, index) => <i key={index} className="suture-mote" style={{
      '--mote-x': 11 + index * 23 % 81 + '%',
      '--mote-y': 19 + index * 11 % 58 + '%',
      '--mote-delay': 3820 + index % 9 * 80 + 'ms',
    } as CSSProperties} />)}
  </div>
}


function CraneEffects() {
  return <div className="crane-effects">
    <div className="crane-starry-sky" />
    <img className="crane-guide" src={assetUrl('mia_cinematic_crane_1')} alt="" />
    <div className="crane-wing-light" />
    {Array.from({ length: 34 }, (_, index) => {
      const side = index < 17 ? -1 : 1
      const rank = (index % 17) / 16
      const angle = index * 2.399
      return <i key={index} className="crane-flight" style={{
        '--crane-delay': 820 + index % 9 * 62 + 'ms',
        '--orbit-x': Math.cos(angle) * (10 + rank * 22) + 'cqw',
        '--orbit-y': Math.sin(angle) * (10 + rank * 18) + 'cqh',
        '--wing-x': side * (6 + rank * 37) + 'cqw',
        '--wing-y': (-4 - Math.sin(rank * 2.13) * 26 + (index % 3) * 3) + 'cqh',
        '--wing-angle': side * (-19 + rank * 38) + 'deg',
        '--crane-drift': side * (18 + rank * 30) + 'cqw',
      } as CSSProperties}><img src={assetUrl('mia_cinematic_crane_' + (index % 2 + 1))} alt="" /></i>
    })}
    <div className="crane-dome"><i /></div>
  </div>
}


function ExecutionEffects() {
  return <div className="execution-effects">
    <div className="execution-sight" />
    {[0, 1, 2].map(index => <div key={index} className="execution-seal" style={{
      '--seal-x': 62 + index * 10 + '%',
      '--seal-scale': 1 - index * .18,
      '--seal-delay': 820 + index * 235 + 'ms',
    } as CSSProperties}>
      {Array.from({ length: 8 }, (_, mark) => <i key={mark} style={{ rotate: mark * 45 + 'deg' }} />)}
    </div>)}
    <div className="execution-travel" />
    <div className="execution-muzzle" />
    <div className="execution-beam" />
    <div className="execution-impact" />
  </div>
}


function VerdictScales() {
  return <div className="verdict-scales">
    <div className="verdict-pillar"><i /></div>
    <div className="verdict-balance">
      <i /><i /><b className="verdict-pivot" />
    </div>
  </div>
}

function VerdictStrike() {
  return <div className="verdict-effects">
    {Array.from({ length: 4 }, (_, index) => <div key={index} className="verdict-seal" style={{
      '--seal-height': (16 + index * 11) + '%',
      '--seal-delay': 1970 + index * 260 + 'ms',
      '--seal-angle': (index % 2 ? -9 : 9) + 'deg',
    } as CSSProperties}><i /><i /></div>)}
    <div className="verdict-column"><i /></div>
    <div className="verdict-mark" />
    <div className="verdict-wave" />
    {Array.from({ length: 18 }, (_, index) => <i key={index} className="verdict-mote" style={{
      '--mote-x': 16 + index * 31 % 68 + '%',
      '--mote-y': 27 + index * 13 % 59 + '%',
      '--mote-delay': 4540 + index % 9 * 76 + 'ms',
    } as CSSProperties} />)}
  </div>
}


function GreatswordEffects() {
  return <div className="greatsword-effects">
    <div className="greatsword-charge" />
    <div className="greatsword-fall" />
    <div className="greatsword-fault" />
    <div className="greatsword-wave" />
    {Array.from({ length: 19 }, (_, index) => <i key={index} className="greatsword-grit" style={{
      '--grit-x': (index % 2 ? -1 : 1) * (6 + index * 11 % 44) + 'cqw',
      '--grit-y': -(7 + index * 17 % 21) + 'cqh',
      '--grit-angle': index * 37 + 'deg',
      '--grit-delay': (index < 5 ? 160 + index * 78 : 3650 + index % 9 * 31) + 'ms',
    } as CSSProperties} />)}
  </div>
}


function ConfessionEffects() {
  return <div className="confession-effects">
    {[-153, -106, -56, -19, 33, 76, 129, 168].map((angle, index) => <div key={angle}
      className="confession-chain" style={{
        '--chain-angle': angle + 'deg',
        '--chain-delay': (index < 2 ? 825 + index * 140 : 1900 + index * 112) + 'ms',
        '--chain-span': (index % 2 ? 44 : 55) + 'cqw',
      } as CSSProperties}>
      {Array.from({ length: 12 }, (_, link) => <i key={link} />)}
      <b className="confession-chain-seal" />
    </div>)}
    <div className="confession-tension" />
    <div className="confession-protection"><i /><i /></div>
  </div>
}


const rewriteSlices = [
  ['0% 0%, 100% 0%, 100% 29%, 0% 42%', '-6cqw', '-6cqh', '-5deg'],
  ['0% 42%, 100% 29%, 100% 67%, 0% 76%', '8cqw', '1cqh', '3deg'],
  ['0% 76%, 100% 67%, 100% 100%, 0% 100%', '-5cqw', '8cqh', '-3deg'],
] as const

function RewriteLayers() {
  const record = assetUrl('ultimate_background_lucia')
  return <div className="rewrite-layers" style={{ '--rewrite-art': `url(${record})` } as CSSProperties}>
    <div className="rewrite-page-fold" />
    {rewriteSlices.map(([clip, x, y, tilt]) => <i key={clip} className="rewrite-slice" style={{
      '--slice-clip': `polygon(${clip})`, '--slice-x': x, '--slice-y': y, '--slice-tilt': tilt,
    } as CSSProperties} />)}
    <div className="rewrite-grid" />
  </div>
}

function RewriteMarks() {
  return <div className="rewrite-marks">
    <div className="rewrite-ink"><i /><i /></div>
    {Array.from({ length: 20 }, (_, index) => <i key={index} className="rewrite-annotation" style={{
      '--mark-x': 10 + index % 5 * 20 + (index % 3 - 1) * 3 + '%',
      '--mark-y': 14 + Math.floor(index / 5) * 21 + '%',
      '--mark-angle': index % 4 * 26 - 42 + 'deg',
      '--mark-delay': 3510 + index % 10 * 35 + 'ms',
    } as CSSProperties}><b /></i>)}
    <div className="rewrite-ripple" />
  </div>
}


function GrimoireEffects() {
  return <div className="grimoire-effects">
    <div className="grimoire-ink-edge" />
    <div className="grimoire-book">
      <div className="grimoire-cover"><i /></div>
      {Array.from({ length: 7 }, (_, index) => <i key={index} className="grimoire-page"
        style={{ '--page-depth': index * .23 + 'cqh', '--page-delay': 1040 + index * 83 + 'ms',
          '--page-turn': -138 + index * 12 + 'deg' } as CSSProperties} />)}
      {[-36, 32].map((angle, index) => <div key={angle} className="grimoire-chain"
        style={{ '--seal-angle': angle + 'deg', '--chain-slide': (index ? 22 : -22) + 'cqh' } as CSSProperties}>
        {Array.from({ length: 11 }, (_, link) => <i key={link} />)}
      </div>)}
    </div>
    <div className="grimoire-plume"><i /><i /><i /></div>
    {[0, 1, 2, 3].map(index => <div key={index} className="grimoire-glyph" style={{
      '--glyph-size': 1 - index * .18, '--glyph-turn': (index % 2 ? -1 : 1) * (22 + index * 18) + 'deg',
      '--glyph-delay': index * 110 + 'ms',
    } as CSSProperties}><i /><i /><i /></div>)}
    <div className="grimoire-wave" />
  </div>
}


function TimestopEchoes({ poses }: { poses: CinematicSequence['poses'] }) {
  return <div className="timestop-echoes">
    {[4, 5, 7].map((shot, index) => <img key={shot} className="timestop-echo" src={assetUrl(poses[shot].asset)}
      alt="" style={{ '--echo-offset': (-14 + index * 11) + 'cqw',
        '--echo-at': 2210 + index * 420 + 'ms' } as CSSProperties} />)}
  </div>
}

function TimestopEffects() {
  return <div className="timestop-effects">
    <div className="timestop-clock">
      {Array.from({ length: 12 }, (_, index) => <i key={index} style={{ rotate: index * 30 + 'deg' }} />)}
      <b /><i className="timestop-second" />
    </div>
    {Array.from({ length: 26 }, (_, index) => <i key={index} className="timestop-fragment" style={{
      '--frag-x': 7 + index * 31 % 86 + '%', '--frag-y': 11 + index * 23 % 73 + '%',
      '--frag-scale': .48 + index % 6 * .23,
      '--frag-tilt': index * 51 + 'deg',
      '--frag-dx': (index % 2 ? -1 : 1) * (12 + index % 8 * 6) + 'cqw',
      '--frag-dy': (index % 3 ? -1 : 1) * (9 + index % 7 * 7) + 'cqh',
    } as CSSProperties} />)}
    <div className="timestop-restart"><i /><i /></div>
    <div className="timestop-ripple" />
  </div>
}


function PorcelainMask({ style, className = '' }: { style?: CSSProperties; className?: string }) {
  return <i className={'porcelain-mask ' + className} style={style}><b /><b /><span /></i>
}

function MasqueradeStage() {
  const stage = assetUrl('ultimate_background_erika')
  return <div className="masquerade-stage" style={{ '--stage-art': `url(${stage})` } as CSSProperties}>
    <div className="masquerade-set" /><div className="masquerade-spotlight" />
    <PorcelainMask className="masquerade-emblem" />
    {[-1, 1].map(side => <i key={side} className="masquerade-shadow" style={{ '--shadow-side': side } as CSSProperties} />)}
  </div>
}

function MasqueradeFinale() {
  return <div className="masquerade-finale">
    {Array.from({ length: 21 }, (_, index) => {
      const angle = index * 2.39996
      return <PorcelainMask key={index} className="masquerade-trace" style={{
        '--mask-x': Math.cos(angle) * (20 + index * 17 % 28) + 'cqw',
        '--mask-y': Math.sin(angle) * (17 + index * 23 % 24) + 'cqh',
        '--mask-tilt': (index % 2 ? -1 : 1) * (12 + index % 5 * 11) + 'deg',
        '--mask-scale': .47 + index % 6 * .09,
      } as CSSProperties} />
    })}
    <div className="masquerade-dust" />
    <div className="masquerade-curtain masquerade-curtain-left" />
    <div className="masquerade-curtain masquerade-curtain-right" />
  </div>
}
