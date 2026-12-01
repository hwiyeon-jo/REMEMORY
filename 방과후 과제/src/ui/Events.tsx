import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { eventRewards, eventStatus } from '../game/events'
import type { EventId } from '../game/events'
import { useGame } from '../store'
import { adminAccountId } from '../game/accounts'
import { Visual } from './visuals'

export function EventsScreen() {
  const progress = useGame(state => state.save.progress)
  const admin = useGame(state => state.account === adminAccountId)
  const claim = useGame(state => state.claimEvent)
  const [selection, select] = useState<EventId>('welcome')
  if (!progress) return <Navigate to="/" replace />
  const event = eventRewards.find(reward => reward.id === selection) ?? eventRewards[0]
  const status = eventStatus(progress, event)
  return <section className="draw-screen">
    <header className="draw-header roster-header">
      <Link to="/home">← 메인</Link><h1>이벤트</h1>
      <div className="draw-balance"><Visual id="currency_memory" kind="wallet-icon" />
        <span>기억 결정 <strong>{admin ? '∞' : progress.wallet.memory.toLocaleString('ko-KR')}</strong></span>
      </div>
    </header>
    <div className="draw-layout event-layout">
      <nav className="draw-navigation event-navigation" aria-label="이벤트 목록">
        {eventRewards.map(reward => {
          const state = eventStatus(progress, reward)
          return <button key={reward.id} type="button" aria-pressed={selection === reward.id} onClick={() => select(reward.id)}>
            <Visual id={reward.background} kind="draw-nav-art" />
            <span>{reward.title}</span>
            <small>{state === 'claimed' ? '수령 완료' : state === 'ready' ? '수령 가능' : '잠김'}</small>
          </button>
        })}
      </nav>
      <article className="draw-banner event-banner" data-event={event.id} aria-label={event.title}>
        <Visual id={event.background} kind="event-scene-art" />
        <Visual id="event_scene_frame" kind="event-scene-frame" />
        <div className="event-reward">
          <Visual id="event_reward_card" kind="event-reward-art" />
          <div className="event-reward-content">
            <div className="event-prize" aria-label={'기억 결정 ' + event.memory.toLocaleString('ko-KR') + '개'}>
              <Visual id="currency_memory" kind="event-prize-icon" />
              <strong>{event.memory.toLocaleString('ko-KR')}</strong>
            </div>
            <button type="button" className="primary event-claim" disabled={status !== 'ready'} onClick={() => claim(event.id)}>
              {status === 'claimed' ? '수령 완료' : status === 'locked' ? '잠김' : '보상 수령'}
            </button>
          </div>
        </div>
      </article>
    </div>
  </section>
}

