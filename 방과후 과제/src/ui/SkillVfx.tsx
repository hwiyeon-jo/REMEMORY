import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Battle } from '../game/types'
import { battleCard } from '../data/cards'
import { assetUrl } from '../data/assets'
import { registeredSkillSound } from '../data/audio'
import { gameAudio } from './audioManager'
import type { RosterId } from '../data/roster'
import { cinematicSequences, frameTime, ultimateDirection, ultimateDurationMs } from '../data/ultimateDirection'

const advanceMs = 310
const retreatMs = 350
const removedActionMs = 1050
function ultimateCue(id: string) {
  const card = battleCard(id)
  return card?.slot === 'skill3' && card.ownerId ? ultimateDirection[card.ownerId] : undefined
}
export const isUltimateCast = (id: string) => !!ultimateCue(id)
function playableSequence(id: string) {
  const owner = battleCard(id)?.ownerId
  return owner && isUltimateCast(id) ? cinematicSequences[owner] : undefined
}

export function cinematicLead(id: string) {
  const cue = ultimateCue(id)
  return cue ? frameTime(cue.impact) - removedActionMs : 0
}

const closeRangeCards = new Set([
  'ian_attack', 'vera_attack', 'edwin_attack', 'adel_attack', 'garen_attack', 'rivea_attack',
  'vera_skill1', 'garen_skill1', 'sion_skill1',
])

export const cardCastTime = (id: string) => {
  switch (battleCard(id)?.slot) {
    case 'attack': return 500
    case 'defense':
    case 'skill1':
    case 'skill2': return 667
    case 'skill3': return 1050
    default: return 0
  }
}
export const ultimateStrikeMs = 640

export function cardSequenceTime(id: string) {
  const sequence = playableSequence(id)
  if (sequence) return cinematicLead(id) + sequence.duration + ultimateStrikeMs
  return isUltimateCast(id) ? ultimateDurationMs - removedActionMs : advanceMs + cardCastTime(id) + retreatMs
}

export function cardVfxPresentation(id: string) {
  const card = battleCard(id)
  const enemy = card?.targetType === 'enemy' || card?.targetType === 'enemies'
  const damage = card?.effects.some(effect => effect.type === 'DAMAGE')
  const kind = damage && closeRangeCards.has(id) ? 'melee' : damage && enemy ? 'projectile'
    : enemy ? 'mark' : card?.targetType === 'allies' ? 'support' : 'self'
  const windup = kind === 'melee' ? (card?.slot === 'attack' ? 195 : 276)
    : card?.slot === 'attack' ? 150 : 211
  const contact = kind === 'melee' ? 0 : kind === 'projectile' ? (card?.slot === 'attack' ? 205 : 241)
    : kind === 'mark' ? 152 : kind === 'support' ? 86 : 44
  return { kind, windup, contact }
}

export const cardEffectStartTime = (id: string) => isUltimateCast(id)
  ? cinematicLead(id) + (playableSequence(id)?.duration ?? 0)
  : advanceMs + (battleCard(id)?.slot === 'defense' ? 280 : cardVfxPresentation(id).windup)
export const cardImpactDelayMs = (id: string) => cardEffectStartTime(id) + (isUltimateCast(id) ? 0 : cardVfxPresentation(id).contact)

export const impactIntervalMs = 520

export function impactCount(motion: Battle['motion'], target?: string) {
  return Math.max(1, target ? motion?.impactHits?.[target] ?? 0 : Math.max(0, ...Object.values(motion?.impactHits ?? {})))
}

export const extraImpactTime = (motion: Battle['motion']) => (impactCount(motion) - 1) * impactIntervalMs

export type Cast = NonNullable<Battle['motion']> & { key: string; reduced: boolean }
export type CastPhase = 'advance' | 'cast' | 'retreat'

export function useCardCasts(motion: Battle['motion'], turn: number, reduced: boolean) {
  const [casts, setCasts] = useState<Cast[]>([])
  const timers = useRef(new Set<number>())
  const lastCast = useRef('')
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(window.clearTimeout)
  }, [])
  useLayoutEffect(() => {
    if (reduced) {
      timers.current.forEach(window.clearTimeout)
      timers.current.clear()
      setCasts(previous => previous.length ? [] : previous)
      return
    }
    if (!motion || !cardCastTime(motion.animationId)) return
    const key = turn + ':' + motion.serial
    if (lastCast.current === key) return
    lastCast.current = key
    setCasts(previous => [...previous, { ...motion, key, reduced }])
    const timer = window.setTimeout(() => {
      timers.current.delete(timer)
      setCasts(previous => previous.filter(cast => cast.key !== key))
    }, cardSequenceTime(motion.animationId) + extraImpactTime(motion) + 64)
    timers.current.add(timer)
  }, [motion, reduced, turn])
  return casts
}

export function CardAdvance({ cast, children }: { cast?: Cast; children: (phase?: CastPhase) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<{ key: string; value: CastPhase }>()
  const active = cast && !cast.reduced ? cast : undefined
  useLayoutEffect(() => {
    if (!active || !ref.current || isUltimateCast(active.animationId)) return
    const key = active.key
    const actor = ref.current
    const field = actor.closest('.battle-field')
    if (!field) return
    const art = actor.querySelector('.battle-sprite, .unit-art') ?? actor
    const rect = art.getBoundingClientRect()
    const arena = field.getBoundingClientRect()
    const target = closeRangeCards.has(active.animationId)
      ? Array.from(field.querySelectorAll<HTMLElement>('.enemy[data-battle-unit]'))
        .find(unit => active.targets?.includes(unit.dataset.battleUnit ?? ''))
        ?.querySelector('.battle-sprite, .unit-art')?.getBoundingClientRect()
      : undefined
    const x = target
      ? target.left + target.width * .42 - rect.left - rect.width / 2 - rect.height * .14
      : arena.left + arena.width / 2 - rect.left - rect.width / 2
    const y = target ? target.bottom - rect.bottom : 0
    const castEnd = advanceMs + cardCastTime(active.animationId) + extraImpactTime(active)
    const end = castEnd + retreatMs
    const destination = `${x}px ${y}px`
    const move = actor.animate([
      { translate: '0 0', offset: 0, easing: 'ease-out' },
      { translate: destination, offset: advanceMs / end },
      { translate: destination, offset: castEnd / end, easing: 'ease-in-out' },
      { translate: '0 0', offset: 1 },
    ], { duration: end, fill: 'both' })

    let frame = 0
    let previous: CastPhase = 'advance'
    function syncPhase() {
      const elapsed = Number(move.currentTime ?? 0)
      const next = elapsed >= castEnd ? 'retreat' : elapsed >= advanceMs ? 'cast' : 'advance'
      if (next !== previous) {
        previous = next
        setPhase({ key, value: next })
      }
      if (elapsed < end) frame = requestAnimationFrame(syncPhase)
    }
    frame = requestAnimationFrame(syncPhase)
    return () => { cancelAnimationFrame(frame); move.cancel() }
  }, [active])
  const current = active && !isUltimateCast(active.animationId)
    ? (phase?.key === active.key ? phase.value : 'advance') : undefined
  return <div ref={ref} className="battle-actor-art" data-cast-phase={current}>{children(current)}</div>
}

type EffectPoint = { id: string; x: number; y: number; size: number; dx: number; dy: number; delay: number; placement: string }
const motifs = {
  ian: 'card', lea: 'note', noah: 'shard', vera: 'slash',
  sera: 'petal', elise: 'star', edwin: 'cross', mia: 'crane',
  kain: 'round', adel: 'seal', garen: 'blade', rivea: 'link',
  lucia: 'page', moira: 'ink', sion: 'clock', erika: 'mask',
} satisfies Record<RosterId, string>

function PartyShieldVfx({ cast }: { cast: Cast }) {
  const layer = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState<{ left: number; top: number; width: number; height: number }>()
  useLayoutEffect(() => {
    if (cast.reduced) return
    const root = layer.current
    if (!root) return
    const timer = window.setTimeout(() => {
      const bounds = root.getBoundingClientRect()
      if (!bounds.width) return
      const allies = [...(root.closest('.battle-field')?.querySelectorAll<HTMLElement>('.ally[data-battle-unit]') ?? [])]
      if (!allies.length) return

      const sprites = allies.map(unit => (unit.querySelector('.battle-sprite, .unit-art') ?? unit).getBoundingClientRect())
      const height = Math.max(130, ...sprites.map(rect => rect.height)) * 1.15
      const width = height * .77
      const face = Math.max(...sprites.map(rect => rect.right))
      const frontEdge = Math.min(bounds.width - 4, face - bounds.left + width * .28)
      const ground = Math.max(...allies.map(unit => unit.getBoundingClientRect().bottom)) - bounds.top
      setArea({ left: frontEdge - width, top: ground - height * .945, width, height })
    }, cardEffectStartTime(cast.animationId) + 105)
    return () => window.clearTimeout(timer)
  }, [cast])
  return <div ref={layer} className="battle-card-vfx-layer" aria-hidden="true">
    {area && <img className="battle-party-shield" style={area} src={assetUrl('battle_party_defense')} alt=""
      onAnimationStart={() => {
        const id = registeredSkillSound(cast.animationId)
        if (id) gameAudio.play(id)
      }} />}
  </div>
}

export function BattleCardVfx({ cast }: { cast: Cast }) {
  useEffect(() => {
    if (cast.reduced) return
    const timers = Array.from({ length: impactCount(cast) - 1 }, (_, index) =>
      window.setTimeout(() => gameAudio.play('attack_hit'),
        cardImpactDelayMs(cast.animationId) + (index + 1) * impactIntervalMs))
    return () => timers.forEach(window.clearTimeout)
  }, [cast])
  if (playableSequence(cast.animationId)) return <UltimateReturnStrike cast={cast} />
  if (isUltimateCast(cast.animationId)) return null
  return battleCard(cast.animationId)?.slot === 'defense'
    ? <PartyShieldVfx cast={cast} />
    : <IndividualCardVfx cast={cast} />
}

function UltimateReturnStrike({ cast }: { cast: Cast }) {
  const sequence = playableSequence(cast.animationId)
  const theme = sequence?.theme
  const returnTarget = sequence?.returnTarget
  const layer = useRef<HTMLDivElement>(null)
  const [anchors, setAnchors] = useState<{ id: string; x: number; y: number; ally: boolean }[]>([])
  useLayoutEffect(() => {
    const enemies = returnTarget === 'allies' ? [] : cast.impactTargets ?? []
    const allies = returnTarget ? cast.targets ?? [] : []
    if (cast.reduced) return
    const timer = window.setTimeout(() => {
      const sound = registeredSkillSound(cast.animationId)
      if (sound) gameAudio.play(sound)
      if (!enemies.length && !allies.length) return
      const root = layer.current
      const field = root?.closest('.battle-field')
      if (!root || !field) return
      const bounds = root.getBoundingClientRect()
      setAnchors([...field.querySelectorAll<HTMLElement>('.unit[data-battle-unit]')].flatMap(unit => {
        const id = unit.dataset.battleUnit
        const ally = unit.classList.contains('ally')
        if (!id || !(ally ? allies : enemies).includes(id)) return []
        const rect = (unit.querySelector('.battle-sprite, .unit-art') ?? unit).getBoundingClientRect()
        return [{ id, ally, x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height * .47 - bounds.top }]
      }))
    }, cardImpactDelayMs(cast.animationId))
    return () => window.clearTimeout(timer)
  }, [cast, returnTarget])
  const damage = cast.impactDamage
  const damageAnchor = anchors.find(anchor => !anchor.ally)
  return <div ref={layer} className="battle-card-vfx-layer">
    {anchors.map(anchor => <div className="ultimate-return-strike" key={anchor.id} data-theme={theme} data-ally={anchor.ally}
      style={{ left: anchor.x, top: anchor.y }}>
      <i aria-hidden="true" /><b aria-hidden="true" />
      {!anchor.ally && <RepeatImpacts count={impactCount(cast, anchor.id)} delay={0} />}
      {anchor === damageAnchor && damage && (damage.hp > 0 || damage.shield > 0) &&
        <span className="ultimate-return-damage" role="status">
          {damage.hp > 0 && <strong aria-label={'적군 공용 체력 피해 ' + damage.hp}>−{damage.hp}</strong>}
          {damage.shield > 0 && <small>보호막 −{damage.shield}</small>}
        </span>}
    </div>)}
  </div>
}

const skillMotionStyles = {
  ian: ['throw', 5], lea: ['wave', 3], noah: ['shatter', 4], vera: ['slash', 2],
  sera: ['rise', 4], elise: ['flutter', 4], edwin: ['rise', 3], mia: ['flutter', 5],
  kain: ['tracer', 1], adel: ['drop', 3], garen: ['slash', 2], rivea: ['bind', 3],
  lucia: ['orbit', 4], moira: ['wave', 3], sion: ['shatter', 4], erika: ['orbit', 4],
} as const satisfies Record<RosterId, readonly [string, number]>

function IndividualCardVfx({ cast }: { cast: Cast }) {
  const layer = useRef<HTMLDivElement>(null)
  const [points, setPoints] = useState<EffectPoint[]>([])
  const [failedSources, setFailedSources] = useState<string[]>([])
  const soundPlayed = useRef(false)
  const playImpactSound = () => {
    if (soundPlayed.current) return
    soundPlayed.current = true
    const id = registeredSkillSound(cast.animationId)
    if (id) gameAudio.play(id)
  }
  const card = battleCard(cast.animationId)
  const basic = card?.slot === 'attack'
  const { kind, contact } = cardVfxPresentation(cast.animationId)
  const motif = card?.ownerId && motifs[card.ownerId]
  const projectile = card?.ownerId && assetUrl(card.ownerId === 'ian' ? 'ian_flying_memory_card' : 'cinematic_motif_' + card.ownerId)
  const skill = card?.slot === 'skill1' || card?.slot === 'skill2'
  const original = assetUrl('card_effect_battle_' + cast.animationId)
  const skillArt = assetUrl('card_skill_motif_' + cast.animationId)
  const source = [original, assetUrl('card_effect_' + cast.animationId), skillArt, projectile]
    .find(url => url && !failedSources.includes(url))
  const useSkillArt = skill && !!source
  const [motionStyle, pieceCount] = card?.ownerId && skill ? skillMotionStyles[card.ownerId] : ['tracer', 1]
  const pieceArt = [projectile, skillArt].find(url => url && !failedSources.includes(url))
  const isSignatureArt = !!source && source !== projectile
  const projectileAvailable = projectile && !failedSources.includes(projectile) ? projectile : undefined
  const [origin, setOrigin] = useState<EffectPoint>()

  useLayoutEffect(() => {
    for (const url of [original, skillArt]) if (url) new Image().src = url
  }, [original, skillArt])

  useLayoutEffect(() => {
    if (cast.reduced) return
    const field = layer.current?.closest('.battle-field')
    if (!field) return
    const impacts = new Set([...(cast.targets ?? []), ...(cast.impactTargets ?? [])])
    const enemies = [...field.querySelectorAll<HTMLElement>('.enemy[data-battle-unit]')]
      .filter(unit => impacts.has(unit.dataset.battleUnit ?? ''))
    const allies = [...field.querySelectorAll<HTMLElement>('.ally[data-battle-unit]')]
    const caster = allies.find(unit => unit.dataset.battleUnit === cast.actor)
    const recipients = allies.filter(unit => cast.targets?.includes(unit.dataset.battleUnit ?? ''))
    const anchors = [...enemies, ...recipients]
    if (!anchors.length && caster) anchors.push(caster)
    const timer = window.setTimeout(() => {
      const arena = layer.current?.getBoundingClientRect()
      if (!arena?.width || !arena.height || !caster) return
      const measure = (anchor: HTMLElement, placement: EffectPoint['placement']) => {
        const sprite = anchor.querySelector<HTMLElement>('.battle-sprite, .unit-art') ?? anchor
        const rect = sprite.getBoundingClientRect()
        const position = anchor.getBoundingClientRect()
        const style = getComputedStyle(sprite)
        const center = Number(style.getPropertyValue('--sprite-center').trim() || .5)
        const pivot = parseFloat(style.scale) < 0 ? 1 - center : center
        const ground = position.bottom - arena.top
        return {
          id: anchor.dataset.battleUnit ?? '',
          x: (placement === 'support' ? position.left + position.width / 2
            : rect.left + rect.width * (pivot + (anchor === caster && kind === 'projectile' ? .11 : 0))) - arena.left,
          y: placement === 'support' ? ground - rect.height * .26
            : rect.top + rect.height * (placement === 'impact' ? .47 : kind === 'projectile' ? .43 : .59) - arena.top,
          size: Math.min(basic ? 238 : 315, Math.max(115, rect.height * (basic ? .94 : 1.22)), arena.width * .48),
        }
      }
      const start = measure(caster, 'caster')
      setOrigin({ ...start, dx: 0, dy: 0, delay: 0, placement: 'caster' })
      setPoints(anchors.map((anchor, index) => {
        const placement = enemies.includes(anchor) ? 'impact' : card?.targetType === 'allies' || anchor !== caster ? 'support' : 'caster'
        const end = measure(anchor, placement)
        return {
          ...end, dx: end.x - start.x, dy: end.y - start.y, placement,
          delay: placement === 'impact' ? contact : placement === 'support' ? 86 + index * 36 : contact,
        }
      }))
    }, cardEffectStartTime(cast.animationId))
    return () => window.clearTimeout(timer)
  }, [basic, card?.targetType, cast, contact, kind])

  const attackPoints = points.filter(point => point.placement === 'impact')
  const artPoints = attackPoints.length ? attackPoints : points
  const first = artPoints[0]
  const arenaWidth = layer.current?.clientWidth ?? 0
  const anchorXs = artPoints.map(point => point.x)
  const leftmost = first ? Math.min(...anchorXs) : 0
  const rightmost = first ? Math.max(...anchorXs) : 0
  const artSize = first ? Math.min(arenaWidth * .66,
    artPoints.length > 1 ? Math.max(first.size * 1.2, rightmost - leftmost + first.size * .74)
      : first.size) : 0
  const artCenter = (leftmost + rightmost) / 2
  const artHeight = first ? Math.min(artSize * .86, first.size * (first.placement === 'support' ? .75 : .89)) : 0
  const artOffset = first?.placement === 'caster' ? artSize * .14 : 0
  const artX = Math.max(artSize * .47, Math.min(arenaWidth - artSize * .47, artCenter + artOffset))
  const artY = first ? artPoints.reduce((sum, point) => sum + point.y, 0) / artPoints.length : 0
  return <div ref={layer} className="battle-card-vfx-layer" data-element={card?.element}
    data-motif={motif} data-vfx-kind={kind} data-skill-art={useSkillArt || undefined} data-skill-motion={skill ? motionStyle : undefined} aria-hidden="true">
    {first && <div className="card-vfx-art" data-placement={first.placement} data-signature={isSignatureArt || undefined}
      style={{
        left: artX, top: artY, width: artSize, height: artHeight,
        '--art-delay': first.delay + 'ms', '--art-duration': basic ? '350ms' : '470ms',
      } as CSSProperties} onAnimationStart={playImpactSound}>
      {source && !useSkillArt && <img key={source} src={source} alt="" onError={() => setFailedSources(previous => [...previous, source])} />}
    </div>}
    {origin && kind === 'projectile' && <span className="card-vfx-windup" style={{ left: origin.x, top: origin.y }} />}
    {origin && points.map(point => <div key={point.id} className="card-vfx-sequence">
      {skill && pieceArt && kind === 'projectile' && point.placement === 'impact' &&
        Array.from({ length: pieceCount }, (_, index) => {
          const fan = index - (pieceCount - 1) / 2
          const start = Math.round(index * point.delay * .36 / pieceCount)
          return <img key={index} className="battle-skill-piece battle-skill-piece-flight" src={pieceArt} alt=""
            style={{ left: origin.x, top: origin.y,
              '--piece-delay': start + 'ms', '--piece-time': Math.max(60, point.delay - start) + 'ms',
              '--piece-x': point.dx + 'px', '--piece-y': point.dy + 'px',
              '--piece-arc': (motionStyle === 'tracer' ? 0 : -22 + fan * 15) + 'px',
              '--piece-angle': (Math.atan2(point.dy, point.dx) + fan * .22) + 'rad',
            } as CSSProperties} onError={() => setFailedSources(previous => [...previous, pieceArt])} />
        })}
      {(!skill || !pieceArt) && kind === 'projectile' && point.placement === 'impact' && <span className="card-vfx-travel" data-illustrated={!!projectileAvailable || undefined} style={{
        left: origin.x, top: origin.y,
        '--travel-x': point.dx + 'px', '--travel-y': point.dy + 'px',
        '--travel-lift': (card?.ownerId === 'kain' ? 3 : Math.min(44, Math.abs(point.dx) * .16)) + 'px',
        '--travel-angle': Math.atan2(point.dy, point.dx) + 'rad',
        '--impact-delay': point.delay + 'ms',
      } as CSSProperties}>{projectileAvailable && <img src={projectileAvailable} alt="" onError={() => setFailedSources(previous => [...previous, projectileAvailable])} />}</span>}
      {Array.from({ length: point.placement === 'impact' ? impactCount(cast, point.id) : 1 }, (_, strike) => {
      const delay = point.delay + strike * impactIntervalMs
      return <div className="battle-card-vfx" key={strike} data-strike={strike + 1}
      data-effect={cast.animationId} data-effect-anchor={point.id}
      data-placement={point.placement}
      style={{
        left: point.x, top: point.y, width: point.size,
        '--impact-delay': delay + 'ms', '--impact-angle': Math.atan2(point.dy, point.dx) + 'rad',
      } as CSSProperties}>
      {useSkillArt && source && <>
        <img className="battle-skill-illustration" data-main src={source} alt=""
          onError={() => setFailedSources(previous => [...previous, source])} />
        {pieceArt && Array.from({ length: point.placement === 'support' ? Math.min(pieceCount, 3) : pieceCount }, (_, index) => {
          const angle = index * 2.399 + .2
          const side = index % 2 === 0 ? -1 : 1
          const distance = point.size * (index % 3 * .075 + .29)
          return <img key={index} className="battle-skill-illustration battle-skill-piece battle-skill-piece-release"
            data-trail src={pieceArt} alt=""
            style={{
              '--piece-delay': Math.max(0, delay - 24 + index * 42) + 'ms',
              '--piece-x': (point.placement === 'support' ? side * distance * .7 : Math.cos(angle) * distance) + 'px',
              '--piece-y': (point.placement === 'support' ? -distance : Math.sin(angle) * distance) + 'px',
              '--piece-angle': (side * (12 + index * 17)) + 'deg',
            } as CSSProperties} onError={() => setFailedSources(previous => [...previous, pieceArt])} />
        })}
      </>}
      <span className="card-vfx-wave" />
      <span className="card-vfx-contact" />
      {strike > 0 && !useSkillArt && <RepeatImpacts count={2} delay={delay - impactIntervalMs} />}
      {Array.from({ length: 6 }, (_, index) => {
        const angle = index * 2.399 + cast.serial
        const distance = (0.2 + index % 4 * .12) * point.size
        return <i key={index} className="card-vfx-particle" style={{
          '--spark-x': Math.cos(angle) * distance + 'px',
          '--spark-y': Math.sin(angle) * distance + 'px',
          '--spark-size': (5 + index % 4 * 3) + 'px',
          '--spark-angle': angle + 'rad',
          '--spark-delay': index % 4 * 19 + 'ms',
        } as CSSProperties} />
      })}
      </div>
      })}
    </div>)}
  </div>
}


function RepeatImpacts({ count, delay }: { count: number; delay: number }) {
  return Array.from({ length: count - 1 }, (_, index) =>
    <span key={index} className="battle-repeat-impact" style={{
      animationDelay: delay + (index + 1) * impactIntervalMs + 'ms',
      rotate: (index % 2 === 0 ? 24 : -28) + 'deg',
    }} />)
}
