import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { cardById } from '../data/cards'
import { chapters, story } from '../data/story'
import type { Node } from '../data/story'
import { textOf } from '../game/progress'
import type { Progress, Settings } from '../game/progress'
import { useGame } from '../store'
import { BattleScreen, Log } from './Battle'
import { CardFace, Visual } from './visuals'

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
  if (!progress) return <section className="panel"><h1>기록이 없습니다</h1><Link to="/">타이틀로 돌아가기</Link></section>
  const node = story[progress.nodeId]
  if (node.type === 'battle') return <BattleScreen key={progress.nodeId} node={node} />
  if (node.type === 'reward') return <RewardScreen key={progress.nodeId} node={node} />
  if (node.type === 'ending') return <section className="panel ending">
    <p className="eyebrow">챕터 1 클리어</p>
    <h1>{chapters[2]}</h1>
    <p>{node.text}</p>
    <div className="actions"><Link className="primary" to="/chapters">챕터 2 예고</Link><Link to="/">타이틀</Link></div>
  </section>
  return <StoryScreen key={progress.nodeId} progress={progress} node={node} />
}

const locations = { ward: '제7 격리병동', street: '네메시스 구시가지', court: '기록재판소', bell: '네메시스 종탑' }

function StoryScreen({ progress, node }: { progress: Progress; node: Node }) {
  const { advance, save } = useGame()
  const [history, showHistory] = useState(false)
  const speaker = node.type === 'dialogue' ? node.speaker : '이안의 기록'
  const portrait = node.type === 'dialogue' ? node.portrait : undefined
  return <section className={'scene scene-' + node.background}>
    <Visual id={'background_' + node.background} kind="scene-bg" />
    <div className="scene-top">
      <div><p className="eyebrow">{progress.chapter === 0 ? '프롤로그' : '챕터 1 · 제' + node.act + '막'}</p><h1>{chapters[progress.chapter]}</h1></div>
      <span>{locations[node.background]}</span>
    </div>
    {portrait && <Visual id={portrait} kind="portrait" />}
    <div className="dialogue panel">
      <div className="dialogue-head"><strong>{speaker}</strong><button className="small" aria-expanded={history} onClick={() => showHistory(!history)}>{history ? '기록 닫기' : '대화 기록'}</button></div>
      {history ? (progress.history.length ? <Log entries={progress.history} /> : <p>아직 이전 기록이 없습니다.</p>) :
        <><Typewriter text={textOf(progress)} speed={save.settings.reducedMotion ? 'instant' : save.settings.speed} />
        <div className="actions">
          {node.type === 'choice' ? node.options.map((option, index) => <button key={option.label} onClick={() => advance(index)}>{option.label}</button>) :
            <button className="primary" onClick={() => advance()}>다음 →</button>}
        </div></>}
    </div>
  </section>
}

export function RewardScreen({ node }: { node: Extract<Node, { type: 'reward' }> }) {
  const claim = useGame(state => state.claim)
  const [choice, choose] = useState<string>()
  return <section className="panel reward">
    <p className="eyebrow">전투 승리</p>
    <h1>기억의 파편</h1>
    <p>카드 한 장을 골라 보관하세요. 획득한 카드는 덱 관리에서 장착할 수 있습니다.</p>
    <div className="reward-cards">{node.cards.map(id => <button key={id} className={'card ' + (choice === id ? 'selected' : '')}
      aria-pressed={choice === id} onClick={() => choose(choice === id ? undefined : id)}><CardFace card={cardById[id]} /></button>)}</div>
    <div className="actions"><button className="primary" disabled={!choice} onClick={() => claim(choice)}>카드 획득 및 진행</button>
      <button onClick={() => claim()}>보상 건너뛰기</button></div>
  </section>
}
