import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, DragEvent } from 'react'
import { Navigate } from 'react-router'
import { battleCard } from '../data/cards'
import { bossActionPoses, bossIllustratedTimeline, bossUltimates } from '../data/bossUltimates'
import { assetUrl, enemyArtId } from '../data/assets'
import { characterEffects, type RosterId } from '../data/roster'
import type { Node } from '../data/story'
import { elementInfo } from '../game/elements'
import { formationOf } from '../game/progress'
import { advanceEnemyTurn, cardCost, cardError, followingIntent, groupHealth, isHarmfulStatus, oblivionTier, previewCardDamage, retainsAtTurnEnd, statusNames } from '../game/battle'
import type { Action, Battle, Status, Unit } from '../game/types'
import { useGame } from '../store'
import { CardFace, Visual } from './visuals'
import { BattleCardVfx, CardAdvance, cardCastTime, cardSequenceTime, cinematicLead, isUltimateCast, useCardCasts } from './SkillVfx'
import { UltimateCinematic } from './UltimateCinematic'
import { BossActionCinematic } from './BossActionCinematic'
import { BattleSprite, EnemyBattleSprite, downMotionDuration, hasBattleSprite, idleMotionDuration } from './BattleSprite'
import { cardDrawIntervalMs } from './audioEvents'
import { gameAudio } from './audioManager'

const intentText: Record<Action['type'], string> = {
  attack: '공격', ultimate: '필살기', shield: '방어', strength: '강화', curse: '의심 추가', weak: '약화 부여',
}
const describeIntent = (intent: Action) => intentText[intent.type] + ' ' + intent.amount
const cardDragType = 'application/x-rememory-card'
const cardReturnIntervalMs = 32
const idleIntervalMs = 4000
const rangedEnemies = new Set(['screamCollector', 'abyssKeeper', 'remains', 'abel'])
const bossImpactMs = 540
const bossEntranceCutInMs = 1700
const bossEntranceRunMs = 850
const enemyApproachMs = 400
const enemyStrikeMs = 560
const enemyRetreatMs = 400

function GroupHealth({ units, label, sharedShield }: { units: Unit[]; label: string; sharedShield?: boolean }) {
  const { hp, max } = groupHealth(units)
  const shield = sharedShield ? units.reduce((sum, unit) => sum + unit.shield, 0) : 0
  return <div className="battle-group-health">
    <span>{label} HP <b>{hp}/{max}</b>{shield > 0 && <b className="battle-shield">보호막 {shield}</b>}</span>
    <div className="battle-health-track">
      <Visual id="battle_health_frame" kind="battle-health-frame" />
      <div className="battle-health-gauge">
        <meter min={0} max={max} value={hp} aria-label={label + ' 전체 체력'} />
        {shield > 0 && <span className="battle-shield-track" aria-hidden="true" style={{ width: Math.min(100, shield / max * 100) + '%' }} />}
      </div>
    </div>
  </div>
}

// Ground depth sampled from the painted floor of each chapter background.
const chapterFloor = [.63, .69, .67, .69, .67, .69]

export function BattleScreen({ node }: { node: Extract<Node, { type: 'battle' }> }) {
  const { battle, abandonBattle, play, endTurn, advanceEnemy, save, settings } = useGame()
  const [pending, setPending] = useState<number>()
  const [previewIndex, setPreviewIndex] = useState<number>()
  const previewDialog = useRef<HTMLDialogElement>(null)
  const unitDialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const enemyTravel = useRef<Animation>(null)
  const enemyTravelTimers = useRef<number[]>([])
  const [entranceStep, setEntranceStep] = useState<'cutin' | 'run' | 'done'>('cutin')
  const [bossWindup, setBossWindup] = useState<{ id: string; shot: 'cutin' | 'action' }>()
  const [enemyRun, setEnemyRun] = useState<{ id: string; phase: 'approach' | 'retreat' }>()
  const [inspectId, setInspectId] = useState<string>()
  const pile = useRef<HTMLDivElement>(null)
  const fan = useRef<HTMLDivElement>(null)
  const retainedCount = useRef(0)
  const returnSounds = useRef<number[]>([])
  const touchDrag = useRef<{ index: number; x: number; y: number; moved: boolean }>(null)
  const [transfer, setTransfer] = useState<'draw' | 'return'>()
  const [idleBeat, setIdleBeat] = useState<{ activity: string; count: number }>()
  const [shownDefeat, setShownDefeat] = useState<Battle>()
  const reducedMotion = save.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const cardCasts = useCardCasts(battle?.motion ?? null, battle?.turn ?? 0, reducedMotion)
  const casting = cardCasts.some(cast => !cast.reduced)
  const ultimate = cardCasts.find(cast => isUltimateCast(cast.animationId))
  const [finishedCinematic, setFinishedCinematic] = useState<string>()
  const inCinematic = !!ultimate && !reducedMotion && finishedCinematic !== ultimate.key
  const defeatDelay = !reducedMotion && battle?.result === 'defeat'
    ? Math.max(battle.enemyTurn?.action?.type === 'ultimate' ? bossImpactMs : 0, ...battle.allies.map(unit => downMotionDuration(unit, save.settings.activeOutfits?.some(id => id === unit.id))),
      battle.motion && isUltimateCast(battle.motion.animationId) ? cardSequenceTime(battle.motion.animationId) : 0) : 0
  const enemyTurn = battle?.result === 'playing' ? battle.enemyTurn : null
  const enemyAction = battle?.enemyTurn?.action
  const bossStrike = enemyAction?.type === 'ultimate' ? enemyAction.actor : undefined
  const bossCaster = bossWindup?.id ?? bossStrike
  const bossUltimate = bossCaster ? bossUltimates[bossCaster] : undefined
  const bossEnemy = battle?.enemies.find(enemy => enemy.id === bossCaster)
  const encounterBoss = node.enemies.find(id => bossUltimates[id])
  const openingBoss = battle?.result === 'playing' && battle.turn === 1
    ? battle.enemies.find(enemy => enemy.id === encounterBoss && enemy.isAlive) : undefined
  const openingScene = !reducedMotion && openingBoss && entranceStep === 'cutin' ? openingBoss : undefined
  const enteringBoss = !reducedMotion && entranceStep === 'run' ? openingBoss?.id : undefined
  const entranceBlocking = !!openingScene || !!enteringBoss
  const openingId = openingBoss?.id
  useEffect(() => {
    if (!openingId || reducedMotion || entranceStep === 'done') return
    const timer = window.setTimeout(() => setEntranceStep(entranceStep === 'cutin' ? 'run' : 'done'),
      entranceStep === 'cutin' ? bossEntranceCutInMs : bossEntranceRunMs)
    return () => window.clearTimeout(timer)
  }, [entranceStep, openingId, reducedMotion])
  useEffect(() => {
    if (!encounterBoss) return
    const art = enemyArtId(encounterBoss)
    if (!art) return
    for (const key of ['boss_ultimate_' + art, 'boss_ultimate_background_' + art, 'cinematic_motif_' + art,
      ...bossActionPoses.map(pose => 'boss_action_' + art + '_' + pose),
      ...bossIllustratedTimeline(art).map(({ asset }) => asset)]) {
      const url = assetUrl(key)
      if (url) new Image().src = url
    }
  }, [encounterBoss])
  const playingTurn = battle?.result === 'playing' && !enemyTurn ? battle.turn : undefined
  const idleActivity = playingTurn !== undefined && !reducedMotion && !entranceBlocking
    ? playingTurn + ':' + (battle?.motion?.serial ?? 0) : undefined
  const idleCue = idleBeat && idleBeat.activity === idleActivity ? idleBeat.count : undefined
  const partyIdleMs = idleActivity ? Math.max(0, ...(battle?.allies ?? []).map(unit =>
    idleMotionDuration(unit.id, save.settings.activeOutfits?.some(id => id === unit.id)))) : 0
  const hasBattle = !!battle

  useLayoutEffect(() => {
    const battlefield = field.current
    const stage = battlefield?.closest('.battle-screen')
    if (!battlefield || !stage) return
    const formations = [...battlefield.querySelectorAll<HTMLElement>('.battle-side .units')]
    const alignFloor = () => {
      const bounds = stage.getBoundingClientRect()
      const fieldBounds = battlefield.getBoundingClientRect()
      const imageHeight = Math.max(bounds.height, bounds.width * 9 / 16)
      const imageTop = bounds.top + (bounds.height - imageHeight) * .53
      const paintedFloor = imageTop + imageHeight * (chapterFloor[node.chapter] ?? .69)
      battlefield.style.setProperty('--battle-floor-y', paintedFloor - fieldBounds.top + 'px')
      for (const formation of formations) {
        const sprites = [...formation.querySelectorAll<HTMLElement>('.battle-sprite, .unit-art')]
        const height = Math.max(0, ...sprites.map(sprite => {
          const [scaleX, scaleY = scaleX] = getComputedStyle(sprite).scale.split(' ')
          return sprite.offsetHeight * (Number(scaleY) || 1)
        }))
        const side = formation.parentElement
        if (!side) continue
        const units = [...formation.children].map(unit => unit.getBoundingClientRect())
        const centers = units.map(unit => unit.left + unit.width / 2)
        if (centers.length) {
          const center = (Math.min(...centers) + Math.max(...centers)) / 2
          side.style.setProperty('--battle-health-center', center - side.getBoundingClientRect().left + 'px')
        }
        side.style.setProperty('--battle-health-rise', Math.max(height, formation.offsetHeight) + 'px')
      }
    }
    alignFloor()
    const observer = new ResizeObserver(alignFloor)
    observer.observe(stage)
    observer.observe(battlefield)
    for (const formation of formations) observer.observe(formation)
    return () => observer.disconnect()
  }, [hasBattle, node.chapter])

  useLayoutEffect(() => {
    const dialog = unitDialog.current
    if (inspectId && dialog && !dialog.open) dialog.showModal()
  }, [inspectId])
  useLayoutEffect(() => {
    if (!inCinematic) return
    unitDialog.current?.close()
    previewDialog.current?.close()
  }, [inCinematic])

  useEffect(() => {
    if (!idleActivity || !partyIdleMs) return
    let count = 0
    const trigger = () => {
      setIdleBeat({ activity: idleActivity, count: ++count })
      timer = window.setTimeout(trigger, partyIdleMs + idleIntervalMs)
    }
    let timer = window.setTimeout(trigger, idleIntervalMs)
    return () => window.clearTimeout(timer)
  }, [idleActivity, partyIdleMs])

  useEffect(() => {
    const timers = returnSounds.current
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [])

  useLayoutEffect(() => {
    if (!playingTurn || reducedMotion || !pile.current || !fan.current) {
      setTransfer(undefined)
      return
    }
    const animations = moveCards(pile.current, fan.current, true, index => index >= retainedCount.current)
    if (!animations.length) return
    let active = true
    setTransfer('draw')
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (active) setTransfer(undefined)
    })
    return () => { active = false; animations.forEach(animation => animation.cancel()) }
  }, [playingTurn, reducedMotion])
  useEffect(() => {
    if (!enemyTurn || !battle) return
    const wait = reducedMotion ? 250 : enemyTurn.action ? enemyStrikeMs + enemyRetreatMs : 140
    let impactTimer: number | undefined
    let actionTimer: number | undefined
    const timer = window.setTimeout(() => {
      const nextAction = advanceEnemyTurn(battle).enemyTurn?.action
      const cinematic = nextAction?.type === 'ultimate' ? bossUltimates[nextAction.actor] : undefined
      if (nextAction && cinematic && !reducedMotion) {
        const actor = nextAction.actor
        setBossWindup({ id: actor, shot: 'cutin' })
        actionTimer = window.setTimeout(() => {
          setBossWindup({ id: actor, shot: 'action' })
          impactTimer = window.setTimeout(() => {
            setBossWindup(undefined)
            advanceEnemy()
          }, cinematic.actionMs)
        }, cinematic.durationMs)
        return
      }
      const attacker = nextAction && field.current?.querySelector<HTMLElement>(
        `[data-battle-unit="${nextAction.actor}"] .battle-unit-inspect`)
      const target = nextAction?.target && field.current?.querySelector<HTMLElement>(
        `[data-battle-unit="${nextAction.target}"] .battle-unit-inspect`)
      if (reducedMotion || nextAction?.type !== 'attack' || rangedEnemies.has(nextAction.actor) || !attacker || !target) {
        advanceEnemy()
        return
      }

      const origin = attacker.getBoundingClientRect()
      const destination = target.getBoundingClientRect()
      const dx = Math.min(0, destination.right - origin.left - Math.min(40, origin.width * .32))
      const dy = destination.bottom - origin.bottom
      const duration = enemyApproachMs + enemyStrikeMs + enemyRetreatMs
      const pose = `translate(${dx}px, ${dy}px)`
      enemyTravel.current?.cancel()
      enemyTravel.current = attacker.animate([
        { transform: 'translate(0, 0)', offset: 0, easing: 'ease-out' },
        { transform: pose, offset: enemyApproachMs / duration },
        { transform: pose, offset: (enemyApproachMs + enemyStrikeMs) / duration, easing: 'ease-in-out' },
        { transform: 'translate(0, 0)', offset: 1 },
      ], { duration })
      const id = nextAction.actor
      setEnemyRun({ id, phase: 'approach' })
      enemyTravelTimers.current = [
        window.setTimeout(() => setEnemyRun(undefined), enemyApproachMs),
        window.setTimeout(() => setEnemyRun({ id, phase: 'retreat' }), enemyApproachMs + enemyStrikeMs),
        window.setTimeout(() => setEnemyRun(undefined), duration),
      ]
      impactTimer = window.setTimeout(advanceEnemy, enemyApproachMs)
    }, wait)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(impactTimer)
      window.clearTimeout(actionTimer)
    }
  }, [advanceEnemy, battle, enemyTurn, reducedMotion])
  useEffect(() => () => {
    enemyTravel.current?.cancel()
    enemyTravelTimers.current.forEach(timer => window.clearTimeout(timer))
  }, [])
  useEffect(() => {
    if (!battle || !defeatDelay) return
    const timer = window.setTimeout(() => setShownDefeat(battle), Math.max(defeatDelay, bossStrike ? bossImpactMs : 0))
    return () => window.clearTimeout(timer)
  }, [battle, bossStrike, defeatDelay])
  if (!battle) return null
  if (battle.result === 'defeat' && (!defeatDelay || shownDefeat === battle)) return <Navigate to="/deck" replace />

  const current = battle
  const enemyHp = groupHealth(current.enemies).hp
  const inspectedAlly = inspectId ? current.allies.find(unit => unit.id === inspectId) : undefined
  const inspected = inspectedAlly ?? (inspectId ? current.enemies.find(unit => unit.id === inspectId) : undefined)
  const inspectedEnemy = inspectedAlly ? undefined : current.enemies.find(unit => unit.id === inspectId)
  const inspectedEffect = inspectedAlly && characterEffects[inspectedAlly.id as RosterId]
  const active = pending === undefined ? undefined : battleCard(current.hand[pending])
  const previewToken = previewIndex === undefined ? undefined : current.hand[previewIndex]
  const preview = previewToken && battleCard(previewToken)
  const damagePreview = previewIndex === undefined ? null : previewCardDamage(current, previewIndex)
  const tier = oblivionTier(current.oblivion)
  const slots: (string | null)[] = save.progress ? [...formationOf(save.progress)] : []
  for (const ally of current.allies) {
    const empty = slots.indexOf(null)
    if (empty >= 0 && !slots.includes(ally.id)) slots[empty] = ally.id
  }

  function inspect(unit: Unit) {
    setInspectId(unit.id)
  }

  function choose(index: number, hand?: number) {
    const card = battleCard(current.hand[index])
    if (!card || cardError(current, index)) return
    if (card.handChoice && hand === undefined) {
      setPending(index)
      return
    }
    play(index, { hand })
    setPending(undefined)
  }

  function useHand(index: number) {
    if (casting || entranceBlocking) return
    if (pending === undefined) choose(index)
    else if (pending !== index) choose(pending, index)
  }

  function dropCard(event: DragEvent) {
    if (!event.dataTransfer.types.includes(cardDragType)) return
    event.preventDefault()
    if (!transfer) useHand(Number(event.dataTransfer.getData(cardDragType)))
  }

  function finishTurn() {
    if (casting || entranceBlocking) return
    setPending(undefined)
    const timers = returnSounds.current
    timers.forEach(timer => window.clearTimeout(timer))
    timers.length = 0
    const returning = current.hand.filter(token => !retainsAtTurnEnd(token)).length
    retainedCount.current = current.hand.length - returning
    if (returning) gameAudio.play('card_draw')
    for (let index = 1; index < returning; index++) {
      timers.push(window.setTimeout(() => gameAudio.play('card_draw'), index * cardReturnIntervalMs))
    }
    if (reducedMotion || !pile.current || !fan.current || !returning) return endTurn()
    const stage = fan.current
    setTransfer('return')
    const animations = moveCards(pile.current, stage, false, index => !retainsAtTurnEnd(current.hand[index]))
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (!stage.isConnected) return
      setTransfer(undefined)
      endTurn()
    })
  }

  return <section className="battle-screen" data-ultimate-playing={inCinematic || !!bossWindup || !!openingScene} onDragOver={event => {
    if (event.dataTransfer.types.includes(cardDragType)) event.preventDefault()
  }} onDrop={dropCard}>
    <Visual id={'battle_background_' + node.chapter} kind="battle-stage-background" />
    <header className="battle-top" inert={inCinematic || entranceBlocking || !!bossWindup}>
      <h1>{node.title}</h1>
      <span className="battle-turn" data-enemy-turn={!!current.enemyTurn} role="status">
        {current.enemyTurn ? '적군 턴' : '아군 턴'} <strong>{current.turn}</strong>
      </span>
      <div className="battle-tools">
        <div className="resources battle-resources"><span>행동력 <b>{current.energy}</b>{current.freeNext && ' · 다음 비용 0'}</span>
          <span>망각도 <b>{current.oblivion}</b>/100 · {tier.label}</span></div>
        <details className="battle-settings">
          <summary aria-label="전투 설정">⚙</summary>
          <div className="battle-settings-menu">
            <label><input type="checkbox" checked={save.settings.reducedMotion}
              onChange={event => settings({ reducedMotion: event.target.checked })} /> 애니메이션 감소</label>
            {current.result === 'playing' && <button className="battle-quit" disabled={!!transfer} onClick={() => {
              setPending(undefined)
              setPreviewIndex(undefined)
              abandonBattle()
            }}>전투 그만두기</button>}
          </div>
        </details>
      </div>
      {save.progress?.nodeId === 'tutorial' && <aside className="tutorial-hint battle-tutorial" aria-label="프롤로그 전투 안내">
        <strong>전투 안내</strong>
        <span>{current.enemyTurn ? '적의 행동이 끝나면 행동력이 회복되고 카드가 5장 나와요.' :
          current.energy === 0 ? '행동력을 모두 썼어요. 턴 종료를 누르면 적이 행동해요.' :
          '카드를 클릭하면 효과를 볼 수 있어요. 전투 화면 어디에나 끌어 놓으면 공격은 적에게 자동 적용되고, 방어는 아군 공용 보호막을 만들어요.'}</span>
      </aside>}
    </header>
    {openingScene && <div className="boss-ultimate-scene" data-phase="windup" data-boss-intro="true"
      style={{
        '--boss-cut-in': bossEntranceCutInMs + 'ms',
        '--boss-color': bossUltimates[openingScene.id]?.color,
        '--boss-camera-x': '0%', '--boss-camera-y': '0%', '--boss-camera-zoom': 1.09,
      } as CSSProperties}>
      <Visual id={'battle_background_' + node.chapter} kind="boss-ultimate-backdrop-fallback" />
      <Visual id={'boss_ultimate_background_' + enemyArtId(openingScene.id)} kind="boss-ultimate-backdrop" />
      <Visual id={'boss_ultimate_' + enemyArtId(openingScene.id)} kind="boss-ultimate-portrait" />
      <div className="boss-ultimate-title" role="status"><span>보스 출현</span><strong>{openingScene.name}</strong></div>
    </div>}
    {bossWindup?.shot === 'action' && bossUltimate && bossEnemy &&
      <BossActionCinematic boss={bossUltimate} art={enemyArtId(bossEnemy.id)} chapter={node.chapter} name={bossEnemy.name} />}
    {bossUltimate && bossEnemy && !reducedMotion && bossWindup?.shot !== 'action' &&
      <div className="boss-ultimate-scene" data-phase={bossWindup ? 'windup' : 'impact'} data-motif={bossUltimate.motif}
        style={{
          '--boss-color': bossUltimate.color, '--boss-cut-in': bossUltimate.durationMs + 'ms', '--boss-impact': bossImpactMs + 'ms',
          '--boss-camera-x': bossUltimate.camera.x, '--boss-camera-y': bossUltimate.camera.y, '--boss-camera-zoom': bossUltimate.camera.zoom,
        } as CSSProperties}>
        {bossWindup && <>
          <Visual id={'battle_background_' + node.chapter} kind="boss-ultimate-backdrop-fallback" />
          <Visual id={'boss_ultimate_background_' + enemyArtId(bossEnemy.id)} kind="boss-ultimate-backdrop" />
          <Visual id={'boss_ultimate_' + enemyArtId(bossEnemy.id)} kind="boss-ultimate-portrait" />
          <div className="boss-ultimate-motif" aria-hidden="true" />
          <div className="boss-ultimate-title" role="status">
            <span>{bossEnemy.name}</span><strong>{bossUltimate.name}</strong>
          </div>
        </>}
      </div>}
    <div className="battle-field" ref={field} inert={inCinematic || entranceBlocking || !!bossWindup}>
      <div className="battle-side battle-allies">
        <div className="units" aria-label="아군">
          {current.allies.map(ally => {
            const sprite = hasBattleSprite(ally)
            const cast = cardCasts.find(item => item.actor === ally.id)
            return <div key={ally.id} className="unit ally" aria-label={ally.name} data-hit={enemyAction?.target === ally.id && !!enemyAction.amount}
              data-slot={slots.indexOf(ally.id) + 1} data-battle-unit={ally.id}>
              <CardAdvance cast={cast}>{phase => {
                const moving = phase === 'advance' || phase === 'retreat'
                const motion = phase === 'cast' && cast && !isUltimateCast(cast.animationId) ? cast
                  : current.motion && !cardCastTime(current.motion.animationId) ? current.motion : null
                return <button type="button" className="battle-unit-inspect" aria-label={ally.name + ' 전투 상세'}
                  aria-haspopup="dialog" onClick={() => inspect(ally)}>
                  {sprite ? <BattleSprite unit={ally} motion={motion} travel={moving} idleCue={idleCue} hitAction={enemyAction} />
                    : <Visual id={ally.portraitAssetId} kind="unit-art" baseArt />}
                </button>
              }}</CardAdvance>
            </div>
          })}
        </div>
        <GroupHealth units={current.allies} label="아군" sharedShield />
      </div>
      <div className="battle-side battle-enemies">
        <div className="units" aria-label="적">
          {current.enemies.map(enemy => <div key={enemy.id} className="unit enemy" aria-label={enemy.name} data-battle-unit={enemy.id}
            data-boss={!!bossUltimates[enemy.id] || undefined} data-boss-aura={!!bossUltimates[enemy.id] && enemy.isAlive || undefined}
            style={bossUltimates[enemy.id] ? { '--boss-aura-color': bossUltimates[enemy.id]?.color } as CSSProperties : undefined}
            data-boss-entrance={openingScene?.id === enemy.id ? 'hidden' : enteringBoss === enemy.id ? 'run' : undefined}
            data-attacking={enemyAction?.actor === enemy.id && (enemyAction.type === 'attack' || enemyAction.type === 'ultimate')}>
            <button type="button" className="battle-unit-inspect" aria-label={enemy.name + ' 전투 상세'}
              data-enemy-run={enemy.isAlive && enemyRun?.id === enemy.id ? enemyRun.phase : undefined}
              data-enemy-down={!enemy.isAlive}
              aria-haspopup="dialog" onClick={() => inspect(enemy)}>
              <EnemyBattleSprite unit={enemy} groupHp={enemyHp} motion={current.motion}
                running={enemy.isAlive && (enemyRun?.id === enemy.id || enteringBoss === enemy.id)}
                attacking={enemyAction?.actor === enemy.id && (enemyAction.type === 'attack' || enemyAction.type === 'ultimate')} />
            </button>
          </div>)}
        </div>
        <GroupHealth units={current.enemies} label="적군" />
      </div>
      {cardCasts.map(cast => <BattleCardVfx key={cast.key} cast={cast} />)}
    </div>
    <div className="battle-bottom" inert={inCinematic || entranceBlocking || !!bossWindup}>
      <div ref={pile} className="battle-piles" role="img" aria-label={`카드 더미 ${current.deck.length}장, 버린 카드 ${current.discard.length}장`}>
        <Visual id="battle_deck_stand" kind="battle-deck-stand" />
        <div className="battle-pile-stack" aria-hidden="true">
          <Visual id="battle_card_back" kind="battle-pile-stack-top" />
        </div>
      </div>
      <div className="battle-hand">
        <div className="hand-toolbar">
          <span role="status">{active && active.name + ' · ' + (active.handChoice === 'duplicate' ? '복제할 손패 선택' : '버릴 손패 선택')}</span>
          {active && <button onClick={() => setPending(undefined)}>선택 취소</button>}
        </div>
        <div ref={fan} className="hand battle-fan" aria-label="손패" data-transfer={transfer}
          onDragOver={event => { if (active && event.dataTransfer.types.includes(cardDragType)) event.preventDefault() }}
          onDrop={event => {
            const card = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-hand-index]')
            if (active && card && event.dataTransfer.types.includes(cardDragType) &&
                Number(event.dataTransfer.getData(cardDragType)) === pending) {
              event.preventDefault()
              event.stopPropagation()
              useHand(Number(card.dataset.handIndex))
            }
          }}
          style={{ '--fan-count': Math.max(1, current.hand.length) } as CSSProperties}>
          <Visual id="battle_hand_tray" kind="battle-hand-tray" />
          <Visual id="battle_hand_tray" kind="battle-hand-tray battle-hand-tray-front" />
          {current.hand.map((id, index) => {
            const card = battleCard(id)!
            const canDrag = !transfer && !casting && current.result === 'playing' && (!!active || !cardError(current, index))
            const position = current.hand.length > 1 ? index / (current.hand.length - 1) : .5
            const angle = (position - .5) * Math.min(24, (current.hand.length - 1) * 7)
            return <button key={current.turn + ':' + index} className={'card ' + (pending === index ? 'selected' : '')} aria-pressed={pending === index}
              style={{ '--fan-position': position, '--fan-angle': angle + 'deg', '--fan-drop': Math.abs(angle) ** 2 / 8 + 'px' } as CSSProperties}
              data-hand-index={index} disabled={current.result !== 'playing' || !!transfer}
              draggable={canDrag}
              onDragStart={event => {
                event.dataTransfer.setData(cardDragType, String(index))
                event.dataTransfer.effectAllowed = 'move'
              }}
              onPointerDown={event => {
                touchDrag.current = null
                if (event.pointerType === 'mouse' || !canDrag) return
                touchDrag.current = { index, x: event.clientX, y: event.clientY, moved: false }
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={event => {
                const gesture = touchDrag.current
                if (!gesture || gesture.moved || Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 12) return
                gesture.moved = true
              }}
              onPointerUp={event => {
                const gesture = touchDrag.current
                if (!gesture?.moved) { touchDrag.current = null; return }
                const destination = document.elementFromPoint(event.clientX, event.clientY)
                if (!transfer && destination?.closest('.battle-screen')) {
                  const handTarget = active && destination.closest<HTMLElement>('[data-hand-index]')
                  useHand(handTarget ? Number(handTarget.dataset.handIndex) : gesture.index)
                }
              }}
              onPointerCancel={() => { touchDrag.current = null }}
              onKeyDown={event => {
                if (event.shiftKey && event.key === 'Enter') {
                  event.preventDefault()
                  useHand(index)
                }
              }}
              aria-keyshortcuts="Shift+Enter" aria-haspopup="dialog" title={card.description} onClick={() => {
                if (touchDrag.current?.moved) { touchDrag.current = null; return }
                setPreviewIndex(index)
                previewDialog.current?.showModal()
              }}><CardFace card={card} cost={cardCost(current, card, id)} fullArt />{id.includes('~') && <span className="battle-copy-label">임시 사본</span>}</button>
          })}
        </div>
      </div>
      <button className="primary battle-end-turn" disabled={current.result !== 'playing' || !!transfer || !!enemyTurn || casting || entranceBlocking} onClick={finishTurn}>턴 종료</button>
    </div>
    {inCinematic && <UltimateCinematic key={ultimate.key} animationId={ultimate.animationId} leadMs={cinematicLead(ultimate.animationId)}
      onComplete={() => setFinishedCinematic(ultimate.key)} />}
    <dialog ref={unitDialog} className="battle-unit-dialog" aria-label={inspected ? inspected.name + ' 전투 상세' : '전투 상세'}
      onClose={() => setInspectId(undefined)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      {inspected && <div className="battle-unit-dialog-layout" data-element={inspected.element}>
        <Visual id={inspectedAlly ? inspected.id + '_display' : 'monster_detail_' + enemyArtId(inspected.id)}
          kind="battle-unit-dialog-art" baseArt />
        <div className="battle-unit-dialog-info">
          <button type="button" className="battle-unit-dialog-close" aria-label="상세 보기 닫기"
            onClick={() => unitDialog.current?.close()}>×</button>
          <p>{elementInfo[inspected.element].name}</p>
          <h2>{inspected.name}</h2>
          {inspectedEffect && <p className="character-effect"><strong>{inspectedEffect[0]}</strong>{inspectedEffect[1]}</p>}
          {!inspected.isAlive && <span>쓰러짐</span>}
          {inspectedEnemy?.isAlive && <div className="battle-unit-intent">
            <p><strong>행동 예고</strong> {inspectedEnemy.statusEffects.sleep || inspectedEnemy.statusEffects.cancel
              ? '행동 취소 예정' : (inspectedEnemy.intent.type === 'ultimate' && bossUltimates[inspectedEnemy.id]?.name || describeIntent(inspectedEnemy.intent))}
              {inspectedEnemy.phaseTwo && ` · 페이즈 ${inspectedEnemy.phase}`}</p>
            {current.revealed && <p><strong>이후 행동</strong> {describeIntent(followingIntent(current, inspectedEnemy))}</p>}
          </div>}
          <BattleUnitStatuses unit={inspected} shield={inspectedAlly
            ? current.allies.reduce((sum, unit) => sum + unit.shield, 0) : inspected.shield} shared={!!inspectedAlly} />
        </div>
      </div>}
    </dialog>
    <dialog ref={previewDialog} className="battle-card-preview" aria-label="카드 확대 보기"
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
      {preview && <button className="battle-card-preview-content" aria-label="카드 확대 보기 닫기" onClick={() => previewDialog.current?.close()}>
        <CardFace card={preview} cost={cardCost(current, preview, previewToken)} fullArt />
        {damagePreview && <span className="battle-card-preview-damage">
          <strong>현재 전투 피해</strong>
          <span>적군 공용 HP −{damagePreview.hp}</span>
          {damagePreview.shields.map(({ id, name, shield }, index) => <span key={id + index}>
            {name} · 보호막 −{shield}
          </span>)}
        </span>}
      </button>}
    </dialog>
  </section>
}

const statusUnits: Record<Status, string> = {
  bleed: '중첩', strength: '', weak: '턴', vulnerable: '턴', sleep: '회', cancel: '회',
  mark: '중첩', echo: '중첩', counter: '회', illusion: '회', ward: '회', prepared: '',
}

function BattleUnitStatuses({ unit, shield, shared }: { unit: Unit; shield: number; shared: boolean }) {
  const effects = (Object.entries(unit.statusEffects) as [Status, number][]).filter(([, count]) => count > 0)
  return <section className="battle-unit-statuses" aria-label="상태 효과">
    <h3>상태 효과</h3>
    {effects.length || shield > 0 ? [false, true].map(harmful => {
      const group = effects.filter(([status]) => isHarmfulStatus(status) === harmful)
      const showShield = !harmful && shield > 0
      if (!group.length && !showShield) return null
      return <div className="battle-status-group" key={String(harmful)}>
        <h4>{harmful ? '디버프' : '버프'}</h4>
        <ul>
          {showShield && <li><span>{shared ? '아군 공용 보호막' : '보호막'}</span><b>{shield}</b></li>}
          {group.map(([status, count]) => <li key={status} data-harmful={harmful}>
            <span>{statusNames[status]}</span><b>{statusUnits[status] ? `${count} ${statusUnits[status]}` : `+${count}`}</b>
          </li>)}
        </ul>
      </div>
    }) : <p>현재 상태 효과가 없습니다.</p>}
  </section>
}

function moveCards(pile: HTMLElement, fan: HTMLElement, drawing: boolean, shouldMove: (index: number) => boolean) {
  const topCard = pile.querySelector('.battle-pile-stack-top') ?? pile
  const origin = topCard.getBoundingClientRect()
  const deckScale = .55
  return [...fan.querySelectorAll<HTMLButtonElement>(':scope > .card')].filter((_, index) => shouldMove(index)).map((card, index) => {
    const rect = card.getBoundingClientRect()
    const style = getComputedStyle(card)
    const [pivotX, pivotY] = style.transformOrigin.split(' ').map(value => parseFloat(value))
    const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform)
    // Shrinking a card around its lower pivot also moves its visible center.
    const offset = matrix.transformPoint({ x: card.offsetWidth / 2 - pivotX, y: card.offsetHeight / 2 - pivotY })
    const x = origin.left + origin.width / 2 - rect.left - rect.width / 2 + offset.x * (1 - deckScale)
    const y = origin.top + origin.height / 2 - rect.top - rect.height / 2 + offset.y * (1 - deckScale)
    return card.animate([
      { translate: `${x}px ${y}px`, scale: String(deckScale), opacity: 0 },
      { translate: '0px 0px', scale: '1', opacity: 1 },
    ], {
      direction: drawing ? 'normal' : 'reverse',
      duration: drawing ? 330 : 250,
      delay: index * (drawing ? cardDrawIntervalMs : cardReturnIntervalMs),
      easing: 'ease-in-out',
      fill: drawing ? 'backwards' : 'forwards',
    })
  })
}

export function Log({ entries }: { entries: string[] }) {
  return <ol className="log">{entries.map((line, index) => <li key={index}>{line}</li>)}</ol>
}
