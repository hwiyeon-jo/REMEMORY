import type { RosterId } from '../data/roster'
import { useEffect, useRef, useState } from 'react'
import { illustratedHeroPoses, illustratedOutfitPoses } from '../data/ultimateDirection'
import type { CSSProperties } from 'react'
import centers from '../data/battle-sprite-centers.json'
import feet from '../data/battle-sprite-feet.json'
import { assetUrl, enemyArtId } from '../data/assets'
import type { Battle, Unit } from '../game/types'
import { useGame } from '../store'
import { Visual } from './visuals'
import { cardCastTime, cardImpactDelayMs, extraImpactTime, impactCount, impactIntervalMs, isUltimateCast } from './SkillVfx'
import { ultimateHitstopMs } from './UltimateCinematic'

type MotionState = 'idle' | 'run' | 'attack' | 'defense' | 'skill' | 'skill2' | 'ultimate' | 'hit' | 'down'
type Rect = { x: number; y: number; w: number; h: number }
type SpriteManifest = {
  frame_layout: { sheetWidth: number; sheetHeight: number; rows: Record<string, Rect[]> }
  animation: { rows: Record<string, { fps: number; durations_ms?: number[]; loop: boolean }> }
}
const manifests = import.meta.glob<SpriteManifest>('../data/sprite-manifests/*.json', { eager: true, import: 'default' })
const manifestFor = (id: string) => manifests['../data/sprite-manifests/' + id + '.json']
const sideManifestFor = (id: string) => manifestFor(id + '.side')
const renderManifestFor = (id: string) => manifestFor(id + '.3d')

const idlePlaybackRate = 2
const idleGestureHoldMs = 1000
const frameDuration = (timing: SpriteManifest['animation']['rows'][string], index: number) =>
  timing.durations_ms?.[index] ?? 1000 / timing.fps

export function idleMotionDuration(id: string, outfit = false) {
  const dressed = outfit ? manifestFor(id + '.outfit') : undefined
  const sided = renderManifestFor(id) ?? sideManifestFor(id)
  const sheet = dressed ?? sided ?? manifestFor(id)
  const key = !dressed && sided ? 'side_idle' : 'idle'
  const frames = sheet?.frame_layout.rows[key]
  const timing = sheet?.animation.rows[key]
  if (!frames || frames.length < 2 || !timing) return 0
  return frames.reduce((sum, _, index) => sum + frameDuration(timing, index), 0) / idlePlaybackRate + idleGestureHoldMs
}

const detailPageSize = 24
const detailColumns = 6
const spriteCenters: Record<string, number> = centers
const footBaselines: Record<string, number> = feet
const detailPageUrl = (id: string, row: string, page: number) =>
  assetUrl('battle_detail') + '/' + id + '/' + row + '-' + page + '.webp'

export const hasBattleSprite = (unit: Unit) => !!manifestFor(unit.id) && !!assetUrl('sprite_' + unit.id)

export function downMotionDuration(unit: Unit, outfit = false) {
  const skin = outfit ? manifestFor(unit.id + '.outfit') : undefined
  const skinTiming = skin?.animation.rows.down
  if (skinTiming?.durations_ms) return skinTiming.durations_ms.reduce((sum, duration) => sum + duration, 0)
  const rendered = renderManifestFor(unit.id)
  const key = rendered?.animation.rows.side_down ? 'side_down' : 'down'
  const manifest = key === 'side_down' ? rendered : manifestFor(unit.id)
  const timing = manifest?.animation.rows[key]
  const frames = manifest?.frame_layout.rows[key]
  return timing && frames ? timing.durations_ms?.reduce((sum, duration) => sum + duration, 0) ?? frames.length * 1000 / timing.fps : 0
}

export const enemyFallMs = 880
export const enemyFallStart = (motion: Battle['motion']) => motion ? cardImpactDelayMs(motion.animationId) + extraImpactTime(motion) + 140 : 0

export function enemyFallDuration(unit: Unit) {
  const art = enemyArtId(unit.id)
  const hd = manifestFor('monster.' + art + '.hd')
  const standard = manifestFor('monster.' + art)
  const manifest = hd?.frame_layout.rows.down?.length ? hd : standard
  const row = manifest?.frame_layout.rows.down
  const timing = manifest?.animation.rows.down
  return row?.length && timing
    ? timing.durations_ms?.reduce((sum, duration) => sum + duration, 0) ?? row.length * 1000 / timing.fps
    : enemyFallMs
}

function cardMotion(id: string): MotionState {
  if (id.endsWith('_attack')) return 'attack'
  if (id.endsWith('_defense')) return 'defense'
  if (id.endsWith('_skill2')) return 'skill2'
  if (id.endsWith('_skill3')) return 'ultimate'
  return 'skill'
}

export function BattleSprite({ unit, motion, travel = false, idleCue, hitAction }: {
  unit: Unit; motion: Battle['motion']; travel?: boolean; idleCue?: number; hitAction?: NonNullable<Battle['enemyTurn']>['action']
}) {
  const outfit = useGame(store => store.save.settings.activeOutfits?.some(id => id === unit.id) ?? false)
  const usingUltimate = !!motion && isUltimateCast(motion.animationId)
  useEffect(() => {
    for (const url of [
      assetUrl('sprite_' + unit.id),
      outfit && assetUrl('outfit_sprite_' + unit.id),
      unit.id === 'ian' && assetUrl('ian_flying_memory_card'),
      !usingUltimate && assetUrl('ultimate_background_' + unit.id),
      !usingUltimate && assetUrl('cinematic_motif_' + unit.id),
      ...(!usingUltimate ? (outfit ? illustratedOutfitPoses : illustratedHeroPoses)[unit.id as RosterId]?.map(({ asset }) => assetUrl(asset)) ?? [] : []),
    ]) {
      if (url) new Image().src = url
    }
  }, [unit.id, outfit, usingUltimate])
  const [reaction, setReaction] = useState<{ turnMarker: number; key: number }>()
  const serial = motion?.serial ?? 0
  useEffect(() => {
    if (hitAction?.target === unit.id && hitAction.amount && unit.isAlive) {
      setReaction(value => ({ turnMarker: serial, key: (value?.key ?? 0) + 1 }))
    }
  }, [hitAction, serial, unit.id, unit.isAlive])
  const hit = reaction?.turnMarker === serial
  const state = travel ? 'run' : motion?.actor === unit.id ? cardMotion(motion.animationId)
    : !unit.isAlive ? 'down' : hit ? 'hit' : 'idle'
  const key = [state, state === 'hit' ? reaction?.key : state !== 'idle' && state !== 'down' ? serial : 0].join(':')
  const actionMs = motion?.actor === unit.id ? cardCastTime(motion.animationId) : 0
  const strikes = motion?.actor === unit.id && motion.animationId === 'lea_skill1' ? impactCount(motion) : 1
  return <SpritePlayback key={key + ':' + outfit} strikes={strikes} unit={unit} state={state} actionMs={actionMs} idleCue={idleCue} outfit={outfit} />
}

export function EnemyBattleSprite({ unit, attacking, motion, groupHp, running }: {
  unit: Unit; attacking: boolean; motion: Battle['motion']; groupHp: number; running: boolean
}) {
  const last = useRef({ hp: groupHp, shield: unit.shield, serial: motion?.serial })
  const [hit, setHit] = useState(0)
  const [down, setDown] = useState(false)
  const reduced = useGame(store => store.save.settings.reducedMotion) || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const art = enemyArtId(unit.id)
  const manifest = art && manifestFor('monster.' + art)
  useEffect(() => { if (attacking) setHit(0) }, [attacking])
  useEffect(() => {
    const targeted = motion?.serial !== last.current.serial &&
      (motion?.impactTargets ?? motion?.targets)?.includes(unit.id)
    const damaged = targeted && (groupHp < last.current.hp || unit.shield < last.current.shield)
    last.current = { hp: groupHp, shield: unit.shield, serial: motion?.serial }
    if (!damaged && !(targeted && motion?.impactHits?.[unit.id])) return
    const delay = reduced || !motion ? 0 : cardImpactDelayMs(motion.animationId)
    const timers = Array.from({ length: reduced ? 1 : impactCount(motion, unit.id) }, (_, index) =>
      window.setTimeout(() => setHit(value => value + 1), delay + index * impactIntervalMs))
    timers.push(window.setTimeout(() => setHit(0), delay + (reduced ? 1 : impactCount(motion, unit.id) - 1) * impactIntervalMs + 300))
    return () => timers.forEach(window.clearTimeout)
  }, [groupHp, unit.id, unit.shield, motion, reduced])
  useEffect(() => {
    if (unit.isAlive || reduced) return
    const timer = window.setTimeout(() => setDown(true), enemyFallStart(motion))
    return () => window.clearTimeout(timer)
  }, [unit.isAlive, motion, reduced])
  const isDown = !unit.isAlive && (down || reduced)
  const hd = art && manifestFor('monster.' + art + '.hd')
  const hasDown = !!(hd && hd.frame_layout.rows.down?.length || manifest && manifest.frame_layout.rows.down?.length)
  const state = isDown ? (hasDown ? 'down' : 'idle')
    : running && manifest && manifest.frame_layout.rows.run?.length ? 'run' : attacking ? 'attack' : hit ? 'hit' : 'idle'
  return <div className="enemy-fall-actor" data-falling={isDown && !hasDown && !reduced}>
    {art && manifest ? <SpritePlayback key={state === 'hit' ? 'hit:' + hit : state} unit={unit} state={state} actionMs={0} enemyArt={art}
      freezeHit={state === 'hit' && !!motion && isUltimateCast(motion.animationId)} />
      : <Visual id={unit.portraitAssetId} kind="unit-art" baseArt />}
  </div>
}

const floatingMonsters = new Set(['core', 'choir', 'extractor', 'pulseShadow', 'abyssKeeper', 'lanternWraith'])
const crawlingMonsters = new Set(['watchdog', 'pageEater', 'chainBeast'])

function SpritePlayback({ unit, state, actionMs, idleCue, enemyArt, freezeHit, outfit, strikes = 1 }: {
  unit: Unit; state: MotionState; actionMs: number; idleCue?: number; enemyArt?: string; freezeHit?: boolean; outfit?: boolean; strikes?: number
}) {
  const reduced = useGame(store => store.save.settings.reducedMotion) || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [frame, setFrame] = useState(0)
  const [done, setDone] = useState(false)
  const [failed, setFailed] = useState(false)
  const [sideFailed, setSideFailed] = useState(false)
  const [renderFailed, setRenderFailed] = useState(false)
  const [detailFailed, setDetailFailed] = useState(false)
  const [outfitFailed, setOutfitFailed] = useState(false)
  const [hdFailed, setHdFailed] = useState(false)
  const hdCandidate = enemyArt && !hdFailed ? manifestFor('monster.' + enemyArt + '.hd') : undefined
  const hd = state === 'down' && !hdCandidate?.frame_layout.rows.down?.length ? undefined : hdCandidate
  const manifest = hd || manifestFor(enemyArt ? 'monster.' + enemyArt : unit.id)
  const url = assetUrl(enemyArt ? (hd ? 'monster_sprite_hd_' : 'monster_sprite_') + enemyArt : 'sprite_' + unit.id)
  const requested = state === 'down' || (!done && !reduced) ? state : 'idle'
  const outfitSheet = outfit && !outfitFailed ? manifestFor(unit.id + '.outfit') : undefined
  const useOutfit = !!outfitSheet?.frame_layout.rows[requested]?.length
  const name = useOutfit || manifest?.frame_layout.rows[requested]?.length ? requested : 'idle'
  const render = enemyArt ? undefined : renderManifestFor(unit.id)
  const side = enemyArt ? undefined : sideManifestFor(unit.id)
  const sideKey = 'side_' + name
  const useRender = !useOutfit && name !== 'ultimate' && !renderFailed && !!render?.frame_layout.rows[sideKey]?.length
  const useSide = !useOutfit && name !== 'ultimate' && !useRender && !sideFailed && !!side?.frame_layout.rows[sideKey]?.length
  const sheet = useOutfit ? outfitSheet : useRender ? render : useSide ? side : manifest
  const rowKey = useRender || useSide ? sideKey : name
  const layout = sheet?.frame_layout
  const row = layout?.rows[rowKey]
  const timing = sheet?.animation.rows[rowKey]
  const last = (row?.length ?? 1) - 1
  const idle = name === 'idle'
  const idleTrigger = idle ? idleCue : undefined
  const index = reduced ? (name === 'down' ? last : 0) : idle && !idleTrigger ? 0 : Math.min(frame, last)
  useEffect(() => {
    if (reduced || failed || !timing || !row?.length || (idle && !idleTrigger)) return
    const loop = timing.loop && !idle
    let duration = 0
    const holdFrame = idle && !enemyArt && row.length > 2 ? Math.floor(row.length / 2) : -1
    const ends = row.map((_, index) => {
      duration += frameDuration(timing, index)
      if (index === holdFrame) duration += idleGestureHoldMs * idlePlaybackRate
      return duration
    })
    const repeated = strikes > 1 && name === 'skill'
    const cycle = repeated ? impactIntervalMs : name === 'ultimate' && actionMs ? actionMs
      : idle || loop || name === 'down' ? duration : Math.max(duration, actionMs)
    if (repeated || name === 'ultimate' && actionMs) {
      for (let i = 0; i < last; i++) ends[i] *= cycle / duration
    }
    ends[last] = cycle
    const started = performance.now()
    let request = 0
    let displayed = -1
    const advance = (now: number) => {
      const time = (now - started) * (idle ? idlePlaybackRate : 1)
      const freezeAt = name === 'ultimate' ? Math.max(0, actionMs - 1) : freezeHit ? 36 : Infinity
      const elapsed = time - Math.min(ultimateHitstopMs, Math.max(0, time - freezeAt))
      if (!loop && elapsed >= cycle * (repeated ? strikes : 1)) {
        if (name === 'down') setFrame(last)
        else {
          setFrame(0)
          if (!idle) setDone(true)
        }
        return
      }
      const next = ends.findIndex(end => end > elapsed % cycle)
      if (next !== displayed) { setFrame(next); displayed = next }
      request = requestAnimationFrame(advance)
    }
    request = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(request)
  }, [actionMs, enemyArt, failed, freezeHit, idle, idleTrigger, last, name, reduced, row, strikes, timing])
  const enemyIdle = enemyArt && unit.isAlive && idle && !reduced
    ? floatingMonsters.has(enemyArt) ? 'hover' : crawlingMonsters.has(enemyArt) ? 'coil' : 'breathe'
    : undefined
  const detailId = useOutfit ? unit.id + '.outfit' : enemyArt ? 'monster.' + enemyArt : unit.id
  const detail = !detailFailed && (useRender || !!hd) && footBaselines[detailId] !== undefined
  const page = Math.floor(index / detailPageSize)
  const localIndex = index % detailPageSize
  const pageFrames = Math.min(detailPageSize, (row?.length ?? 0) - page * detailPageSize)
  const nextPageUrl = detail && (row?.length ?? 0) > (page + 1) * detailPageSize
    ? detailPageUrl(detailId, rowKey, page + 1)
    : undefined
  useEffect(() => {
    if (nextPageUrl) new Image().src = nextPageUrl
  }, [nextPageUrl])
  const rect = row?.[index]
  const source = useOutfit ? assetUrl('outfit_sprite_' + unit.id) : useRender ? assetUrl('sprite_render_' + unit.id) : useSide ? assetUrl('sprite_side_' + unit.id) : url
  const nextFrame = layout && source && rect && !failed ? {
    source: detail ? detailPageUrl(detailId, rowKey, page) : source,
    style: detail ? {
      width: (100 * Math.min(detailColumns, pageFrames)) + '%',
      height: (100 * Math.ceil(pageFrames / detailColumns)) + '%',
      left: (-100 * (localIndex % detailColumns)) + '%',
      top: (-100 * Math.floor(localIndex / detailColumns)) + '%',
    } : {
      width: (100 * layout.sheetWidth / rect.w) + '%',
      height: (100 * layout.sheetHeight / rect.h) + '%',
      left: (-100 * rect.x / rect.w) + '%',
      top: (-100 * rect.y / rect.h) + '%',
    },
  } : null
  if (!nextFrame) return <Visual id={unit.portraitAssetId} kind="unit-art" baseArt />
  return <span className="battle-sprite" style={{ '--sprite-foot': footBaselines[detailId] ?? .94, '--sprite-center': spriteCenters[detailId] ?? .5 } as CSSProperties} data-outfit={useOutfit ? unit.id : undefined} data-enemy-idle={enemyIdle} data-detail={detail || undefined} data-native-facing={enemyArt === 'chainBeast' ? 'left' : undefined} data-motion={name} data-resting={!reduced && idle && index === 0 ? true : undefined} data-render={useRender || enemyArt ? '3d' : undefined} aria-hidden="true">
    <img src={nextFrame.source} alt="" onError={() => {
      if (useOutfit) setOutfitFailed(true)
      else if (detail) setDetailFailed(true)
      else if (useRender) setRenderFailed(true)
      else if (useSide) setSideFailed(true)
      else if (hd) setHdFailed(true)
      else setFailed(true)
    }} style={nextFrame.style} />
  </span>
}
