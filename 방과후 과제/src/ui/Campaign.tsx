import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { chapterBosses, chapters, story } from '../data/story'
import type { Node } from '../data/story'
import { advance as nextStory, battleReward, chapterReward, skipStory, textOf } from '../game/progress'
import type { Progress, Settings } from '../game/progress'
import { adminAccountId } from '../game/accounts'
import { useGame } from '../store'
import { BattleScreen, Log } from './Battle'
import { enemyFallDuration, enemyFallStart } from './BattleSprite'
import './victory.css'
import { RewardAmounts, Visual } from './visuals'
import { cardCastTime, cardSequenceTime } from './SkillVfx'

function Typewriter({ text, speed }: { text: string; speed: Settings['speed'] }) {
  const [length, setLength] = useState(0)
  useEffect(() => {
    if (speed === 'instant' || length >= text.length) return
    const timer = window.setTimeout(() => setLength(length + 1), speed === 'fast' ? 10 : 24)
    return () => window.clearTimeout(timer)
  }, [length, speed, text])
  return <button className="story-text" onClick={() => setLength(text.length)} aria-label={text}>
    {speed === 'instant' ? text : text.slice(0, length)}
  </button>
}

export function Campaign() {
  const progress = useGame(state => state.save.progress)
  const battle = useGame(state => state.battle)
  const reduced = useGame(state => state.save.settings.reducedMotion)
  const recentEncounter = useRef<string | undefined>(undefined)
  const [shownVictory, setShownVictory] = useState<typeof battle>(null)
  const winningCard = battle?.result === 'victory' && battle.motion?.animationId
  const victoryDelay = battle?.result === 'victory' && !reduced && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? Math.max(winningCard && cardCastTime(winningCard) ? cardSequenceTime(winningCard) : 0,
      enemyFallStart(battle.motion) + Math.max(0, ...battle.enemies.map(enemyFallDuration)) + 170)
    : 0
  useEffect(() => {
    if (!victoryDelay) return
    const timer = window.setTimeout(() => setShownVictory(battle), victoryDelay + 35)
    return () => window.clearTimeout(timer)
  }, [battle, victoryDelay])
  if (!progress) return <section className="panel"><h1>기록이 없습니다</h1><Link to="/">타이틀로 돌아가기</Link></section>
  const node = story[progress.nodeId]
  if (node.type === 'battle') {
    recentEncounter.current = progress.nodeId
    return <BattleScreen key={progress.nodeId} node={node} />
  }
  const recent = recentEncounter.current && story[recentEncounter.current]
  if (victoryDelay && shownVictory !== battle && recent && recent.type === 'battle') {
    return <BattleScreen key={recentEncounter.current} node={recent} />
  }
  if (node.type === 'reward') return <RewardScreen key={progress.nodeId} node={node} />
  if (node.type === 'ending') return <StoryFrame node={node} className="story-interlude">
    <div className="story-interlude-content">
      <p className="eyebrow">메인 스토리 완료</p>
      <h1>{chapters[node.chapter]}</h1>
      <p>{textOf(progress)}</p>
      <p>챕터 완료 보상 <RewardAmounts reward={chapterReward(node.chapter)} /></p>
      <div className="actions"><Link className="primary" to="/home">메인으로</Link><Link to="/chapters">챕터 목록</Link></div>
    </div>
  </StoryFrame>
  return <StoryScreen progress={progress} node={node} />
}

const locations = { ward: '제7 격리병동', street: '네메시스 구시가지', court: '기록재판소', bell: '네메시스 종탑',
  press: '구시가지 인쇄소', vault: '지하 기억 보관실', stage: '기록재판소 광장', dawn: '종탑의 최상층' }
const exitDuration = 280
const chapterRewardNotices: Partial<Record<string, Node['chapter']>> = {
  lea: 0, preview: 1, vaultVera: 2, stageErika: 3, dawnThreshold: 4,
}
const isConversation = (node: Node) => node.type === 'narration' || node.type === 'dialogue' || node.type === 'choice'
const portraitArt = (id: string) => id.startsWith('enemy_') ? id + '_display' : id.replace(/_portrait$/, '_display')

function AdminBossButton({ chapter }: { chapter: Node['chapter'] }) {
  const admin = useGame(state => state.account === adminAccountId)
  const navigate = useNavigate()
  if (!admin) return null
  return <button type="button" onClick={() => {
    const game = useGame.getState()
    if (game.battle?.result === 'playing') return
    game.openAdminStory(chapterBosses[chapter])
    game.startBattle()
    navigate(useGame.getState().battle ? '/play' : '/deck', { replace: true })
  }}>보스전 바로 시작</button>
}

function StoryFrame({ node, className, children }: { node: Node; className: string; children: ReactNode }) {
  return <section className={'scene scene-' + node.background + ' ' + className}>
    <Visual id={'story_chapter_' + node.chapter} kind="scene-bg story-background" />
    {children}
  </section>
}

function StoryCast({ portrait, speaker, exiting }: {
  portrait?: string; speaker: string; exiting?: { ian: boolean; companion: boolean }
}) {
  return <div className="story-cast" aria-hidden="true">
    <div className="story-character story-character-left" data-exit={exiting?.ian}>
      <Visual id="ian_display" kind="story-character-art" baseArt />
    </div>
    {portrait && <div key={portrait} className="story-character story-character-right" data-exit={exiting?.companion}>
      <Visual id={portraitArt(portrait)} kind="story-character-art" glyph={speaker} baseArt />
    </div>}
  </div>
}

export function BattleLeadIn() {
  const { progress, settings } = useGame(state => state.save)
  if (!progress) return null
  const battle = story[progress.nodeId]
  if (battle.type !== 'battle') return null
  const previous = Object.entries(story).find(([, node]) =>
    (node.type === 'dialogue' || node.type === 'narration') && node.next === progress.nodeId)
  const previousId = previous?.[0]
  const scene = previous?.[1] ?? battle
  const speaker = scene.type === 'dialogue' ? scene.speaker : '이안의 기록'
  const line = previousId ? textOf({ ...progress, nodeId: previousId }) : battle.title
  return <StoryFrame node={scene} className="story-scene">
    <div className="scene-top">
      <div>
        <p className="eyebrow">{battle.chapter ? `챕터 ${battle.chapter} · 제${battle.act}막` : '프롤로그'} · {locations[battle.background]}</p>
        <h1>{chapters[battle.chapter]}</h1>
      </div>
      <div className="actions"><AdminBossButton chapter={battle.chapter} /></div>
    </div>
    <StoryCast portrait={scene.portrait} speaker={speaker} />
    <div className="dialogue story-dialogue">
      <div className="dialogue-head"><strong>{speaker}</strong></div>
      <Typewriter key={progress.nodeId} text={line} speed={settings.reducedMotion ? 'instant' : settings.speed} />
      <div className="actions"><Link className="primary" to="/deck" replace>덱 편성 →</Link></div>
    </div>
  </StoryFrame>
}

function StoryScreen({ progress, node }: { progress: Progress; node: Node }) {
  const advance = useGame(state => state.advance)
  const skip = useGame(state => state.skipStory)
  const settings = useGame(state => state.save.settings)
  const [history, showHistory] = useState(false)
  const [exiting, setExiting] = useState<{ ian: boolean; companion: boolean }>()
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const speaker = node.type === 'dialogue' ? node.speaker : '이안의 기록'
  const portrait = node.portrait
  const completedChapter = chapterRewardNotices[progress.nodeId]

  function proceed(choice?: number, skipping = false) {
    if (timer.current !== undefined) return
    const next = skipping ? skipStory(progress) : nextStory(progress, choice)
    if (next === progress) return
    const nextNode = story[next.nodeId]
    const leaves = !isConversation(nextNode)
    const companion = !!portrait && (leaves || nextNode.portrait !== portrait)
    function commit() {
      timer.current = undefined
      setExiting(undefined)
      showHistory(false)
      if (useGame.getState().save.progress?.nodeId !== progress.nodeId) return
      if (skipping) skip()
      else advance(choice)
    }
    if ((!leaves && !companion) || settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit()
    } else {
      setExiting({ ian: leaves, companion })
      timer.current = window.setTimeout(commit, exitDuration)
    }
  }

  return <StoryFrame node={node} className="story-scene">
    <div className="scene-top">
      <div><p className="eyebrow">{progress.chapter === 0 ? '프롤로그' : `챕터 ${progress.chapter} · 제${node.act}막`} · {locations[node.background]}</p><h1>{chapters[progress.chapter]}</h1></div>
      <div className="actions"><Link to="/chapters">챕터 목록</Link>
        <AdminBossButton chapter={node.chapter} />
        <button type="button" className="story-skip" disabled={!!exiting || node.type === 'choice'} onClick={() => proceed(undefined, true)}>스킵하기</button></div>
    </div>
    <StoryCast portrait={portrait} speaker={speaker} exiting={exiting} />
    <div className="dialogue story-dialogue">
      <div className="dialogue-head"><strong>{speaker}</strong><button className="small" disabled={!!exiting} aria-expanded={history} onClick={() => showHistory(!history)}>{history ? '기록 닫기' : '대화 기록'}</button></div>
      {history ? (progress.history.length ? <Log entries={progress.history} /> : <p>아직 이전 기록이 없습니다.</p>) :
        <><Typewriter key={progress.nodeId} text={textOf(progress)} speed={settings.reducedMotion ? 'instant' : settings.speed} />
        {completedChapter !== undefined && <div className="chapter-reward-notice">
          <strong>{completedChapter ? `챕터 ${completedChapter}` : '프롤로그'} 완료 보상</strong>
          <RewardAmounts reward={chapterReward(completedChapter)} />
        </div>}
        <div className="actions">
          {node.type === 'choice' ? node.options.map((option, index) => <button key={option.label} disabled={!!exiting} onClick={() => proceed(index)}>{option.label}</button>) :
            <button className="primary" disabled={!!exiting} onClick={() => proceed()}>다음 →</button>}
        </div></>}
    </div>
  </StoryFrame>
}

export function RewardScreen({ node }: { node: Extract<Node, { type: 'reward' }> }) {
  const claim = useGame(state => state.claim)
  const motion = useGame(state => state.save.settings.reducedMotion)
  const reward = battleReward(node.chapter)
  return <section className="victory-screen" data-reduced-motion={motion} aria-labelledby="victory-title">
    <Visual id="victory_background" kind="victory-art" />
    <Link to="/chapters" className="victory-back">← 스토리 목록</Link>
    <header className="victory-heading">
      <div className="victory-ornament" aria-hidden="true" />
      <p>전투 승리</p>
      <h1 id="victory-title">전투 결과</h1>
      <span>당신의 승리가 새로운 기억으로 기록되었습니다.</span>
    </header>
    <dl className="victory-rewards" aria-label="최초 승리 보상">
      <div className="victory-reward victory-reward-xp">
        <span className="victory-xp-icon" aria-hidden="true">✧</span>
        <dt>경험치</dt><dd>+{reward.xp.toLocaleString('ko-KR')}</dd>
      </div>
      <div className="victory-reward">
        <Visual id="currency_gold" kind="victory-reward-art" />
        <dt>골드</dt><dd>+{reward.gold.toLocaleString('ko-KR')}</dd>
      </div>
      <div className="victory-reward">
        <Visual id="currency_memory" kind="victory-reward-art" />
        <dt>기억 결정</dt><dd>+{reward.memory.toLocaleString('ko-KR')}</dd>
      </div>
    </dl>
    <button className="victory-continue" onClick={claim}>계속하기</button>
  </section>
}
