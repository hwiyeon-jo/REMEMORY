import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { eventRewards, eventStatus } from '../game/events'
import type { EventId } from '../game/events'
import { useGame } from '../store'
import { Visual } from './visuals'

export function EventsScreen() {
  const progress = useGame(state => state.save.progress)
  const claim = useGame(state => state.claimEvent)
  const [selection, select] = useState<EventId>('welcome')
  if (!progress) return <Navigate to="/" replace />
  const event = eventRewards.find(reward => reward.id === selection) ?? eventRewards[0]
  const status = eventStatus(progress, event)
  return <section className="draw-screen">
    <header className="draw-header roster-header">
      <Link to="/home">← 메인</Link><h1>이벤트</h1>
      <div className="draw-balance"><Visual id="currency_memory" kind="wallet-icon" />
        <span>기억 결정 <strong>{progress.wallet.memory.toLocaleString('ko-KR')}</strong></span>
      </div>
    </header>
    <div className="draw-layout event-layout">
      <nav className="draw-navigation event-navigation" aria-label="이벤트 목록">
        {eventRewards.map(reward => {
          const state = eventStatus(progress, reward)
          return <button key={reward.id} type="button" aria-pressed={selection === reward.id} onClick={() => select(reward.id)}>
            <span>{reward.title}</span>
            <small>{state === 'claimed' ? '수령 완료' : state === 'ready' ? '수령 가능' : '잠김'}</small>
          </button>
        })}
      </nav>
      <article className="draw-banner event-banner" aria-label={event.title}>
        <Visual id={event.background} kind="draw-pickup-art" />
        <div className="draw-description">
          <h2>{event.title}</h2>
          <div className="event-prize"><Visual id="currency_memory" kind="wallet-icon" />
            <strong>기억 결정 {event.memory.toLocaleString('ko-KR')}개</strong>
          </div>
          <button type="button" className="primary" disabled={status !== 'ready'} onClick={() => claim(event.id)}>
            {status === 'claimed' ? '수령 완료' : status === 'locked' ? '잠김' : '보상 수령'}
          </button>
          <p className="draw-status" role="status">{status === 'claimed' ? '보상이 지급됐어요.' :
            status === 'locked' ? (event.id === 'chapter2' || event.id === 'chapter3' || event.id === 'chapter4'
              ? '해당 챕터가 공개된 뒤 완료하면 받을 수 있어요.' : '스토리를 완료하면 받을 수 있어요.') : '계정당 한 번 받을 수 있어요.'}</p>
        </div>
      </article>
    </div>
  </section>
}

