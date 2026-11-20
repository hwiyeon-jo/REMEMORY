import { useState } from 'react'
import { Link } from 'react-router'
import { battleCard } from '../data/cards'
import type { Node } from '../data/story'
import { cardCost, cardError, followingIntent, maxHand, oblivionTier } from '../game/battle'
import type { Action, CardSelection } from '../game/types'
import { useGame } from '../store'
import { CardFace, UnitFace } from './visuals'
import { Motion } from './Motion'

const intentText: Record<Action['type'], string> = {
  attack: '공격', shield: '방어', strength: '강화', curse: '의심 추가', weak: '약화 부여',
}
const describeIntent = (intent: Action) => intentText[intent.type] + ' ' + intent.amount

export function BattleScreen({ node }: { node: Extract<Node, { type: 'battle' }> }) {
  const { battle, startBattle, play, endTurn } = useGame()
  const [pending, setPending] = useState<{ index: number; selection: CardSelection }>()
  if (!battle || battle.result === 'defeat') return <section className="panel briefing">
    <p className="eyebrow">{battle ? '전투 패배' : '전투 체크포인트'}</p>
    <h1>{node.title}</h1>
    <p>{battle ? '모든 아군이 쓰러졌다. 전투 시작 전 기록에서 다시 도전할 수 있다.' : '행동력 3으로 카드를 사용하세요. 대상이 필요한 카드는 손패에서 고른 다음 전장의 대상을 선택하세요.'}</p>
    <div className="actions"><button className="primary" onClick={() => { setPending(undefined); startBattle() }}>{battle ? '다시 도전' : '전투 시작'}</button><Link to="/deck">덱 관리</Link></div>
    {battle && <details><summary>전투 기록</summary><Log entries={battle.log} /></details>}
  </section>

  const current = battle
  const active = pending && battleCard(current.hand[pending.index])
  const selection = pending?.selection ?? {}
  const needAlly = (active?.targetType === 'ally' || active?.targetType === 'ally-enemy') && !selection.ally
  const needEnemy = !needAlly && (active?.targetType === 'enemy' || active?.targetType === 'ally-enemy') && !selection.enemy
  const needHand = !needAlly && !needEnemy && !!active?.handChoice
  const tier = oblivionTier(current.oblivion)

  function choose(index: number, next: CardSelection = {}) {
    const card = battleCard(current.hand[index])
    if (!card || cardError(current, index)) return
    const target = card.targetType
    if (((target === 'ally' || target === 'ally-enemy') && !next.ally) ||
        ((target === 'enemy' || target === 'ally-enemy') && !next.enemy) ||
        (card.handChoice && next.hand === undefined)) {
      setPending({ index, selection: next })
      return
    }
    play(index, next)
    setPending(undefined)
  }

  return <section className="battle-screen">
    <div className="battle-heading">
      <div><p className="eyebrow">전투 · 턴 {current.turn}</p><h1>{node.title}</h1></div>
      <div className="resources"><span>행동력 <b>{current.energy}</b></span>{current.freeNext && <span>다음 카드 비용 0</span>}
        <span>망각도 <b>{current.oblivion}</b>/100 · {tier.label}</span></div>
    </div>
    <div className={'arena arena-' + node.background}>
      <div className="units" aria-label="적">
        {current.enemies.map(enemy => <button key={enemy.id} className="unit enemy" disabled={!enemy.isAlive || !needEnemy}
          onClick={() => pending && choose(pending.index, { ...selection, enemy: enemy.id })}>
          <span className="intent">{!enemy.isAlive ? '격파' : enemy.statusEffects.sleep || enemy.statusEffects.cancel ? '행동 취소 예정' : describeIntent(enemy.intent)}{enemy.phaseTwo && ' · 페이즈 ' + enemy.phase}</span>
          {current.revealed && enemy.isAlive && <span className="unit-stat">이후 의도 · {describeIntent(followingIntent(enemy))}</span>}
          <UnitFace unit={enemy} />
        </button>)}
      </div>
      <div className="units" aria-label="아군">
        {current.allies.map(ally => <button key={ally.id} className="unit ally" disabled={!ally.isAlive || !needAlly}
          onClick={() => pending && choose(pending.index, { ...selection, ally: ally.id })}>
          <UnitFace unit={ally} />
          {current.motion?.actor === ally.id && <Motion key={current.motion.serial} id={current.motion.animationId} />}
        </button>)}
      </div>
    </div>
    <div className="hand-toolbar">
      <div><strong>손패 {current.hand.length}/{maxHand}</strong><span className="muted"> 드로우 {current.deck.length} · 버린 카드 {current.discard.length}</span></div>
      <span role="status">{active ? active.name + ' · ' + (needAlly ? '아군 선택' : needEnemy ? '적 선택' : active.handChoice === 'duplicate' ? '복제할 손패 선택' : '버릴 손패 선택') : '카드를 선택하세요'}</span>
      {pending && <button onClick={() => setPending(undefined)}>선택 취소</button>}
      <button className="primary" onClick={() => { setPending(undefined); endTurn() }}>턴 종료</button>
    </div>
    <div className="hand">
      {current.hand.map((id, index) => {
        const card = battleCard(id)!
        const reason = needHand ? (pending?.index === index ? '다른 손패를 선택하세요.' : '') : cardError(current, index)
        return <button key={index} className={'card ' + (pending?.index === index ? 'selected' : '')} aria-pressed={pending?.index === index}
          disabled={!!reason} title={reason || undefined} onClick={() => {
            if (needHand && pending) choose(pending.index, { ...selection, hand: index })
            else choose(index)
          }}><CardFace card={card} cost={cardCost(current, card)} />{id.includes('~') && <span className="muted">임시 사본</span>}</button>
      })}
    </div>
    <details className="battle-log"><summary>전투 기록 · {current.log.at(-1)}</summary><Log entries={current.log} /></details>
  </section>
}

export function Log({ entries }: { entries: string[] }) {
  return <ol className="log">{entries.map((line, index) => <li key={index}>{line}</li>)}</ol>
}
