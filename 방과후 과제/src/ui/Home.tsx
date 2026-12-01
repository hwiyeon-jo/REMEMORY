import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, Navigate } from 'react-router'
import { cardsByHero } from '../data/cards'
import { assetUrl } from '../data/assets'
import { characterEffects, promotionStats, promotionSteps, recruitment, roster, rosterIds } from '../data/roster'
import type { RosterId } from '../data/roster'
import { chapterFlags, chapters, story } from '../data/story'
import type { Card } from '../game/types'
import { editParty, isOwned, maxPlayerLevel, playerLevel, xpPerLevel } from '../game/progress'
import { achievementCategories, achievements, achievementStatus } from '../game/achievements'
import type { AchievementCategory } from '../game/achievements'
import { elementInfo } from '../game/elements'
import { eventRewards, eventStatus, welcomeMailMemory } from '../game/events'
import { useGame } from '../store'
import { adminAccountId } from '../game/accounts'
import { ProfileAvatar } from './ProfileAvatar'
import { CardFace, menuFrameStyle, RewardAmounts, Visual } from './visuals'

const achievementSeals: Record<AchievementCategory, string> = { stage: '✦', heroes: '♜', equipment: '⚔', codex: '◈' }

const portraitScale: Record<RosterId, number> = {
  ian: 1.24, sera: 1.46, kain: 1.51, lucia: 1.04,
  lea: 1.85, noah: 1.17, vera: 1.82, elise: 1.27,
  edwin: 1.37, mia: 1.23, adel: 1.27, garen: 1.72,
  rivea: 1.25, moira: 1.23, sion: 1.25, erika: 1.23,
}

function portraitFraming(id: RosterId): CSSProperties {
  return { '--portrait-scale': portraitScale[id] } as CSSProperties
}

const lobbyTiles = [
  { id: 'characters', label: '캐릭터' },
  { id: 'weapons', label: '무기 관리' },
  { id: 'draw', label: '뽑기' },
  { id: 'wardrobe', label: '의상실' },
]

function LobbyTileArt({ id, label }: { id: string; label: string }) {
  const image = assetUrl('lobby_ui_' + id)
  const hideStatus = id === 'draw' || id === 'shop'
  const trim = hideStatus || id === 'characters' || id === 'weapons'
  return <>
    <span className="lobby-tile-fallback" aria-hidden="true">{label}</span>
    {image && <span className={'lobby-tile-art' + (trim ? ' lobby-tile-art-trimmed' : '')}>
      <img className="lobby-tile-image" src={image} alt="" onError={event => { event.currentTarget.hidden = true }} />
      {hideStatus && <span className="lobby-tile-status-cover" aria-hidden="true" style={{ backgroundImage: `url("${image}")` }} />}
      {id === 'draw' && <span className="lobby-draw-arrow" aria-hidden="true">↗</span>}
    </span>}
  </>
}

function LobbyEventBanner({ claimable }: { claimable: boolean }) {
  const [slide, setSlide] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setSlide(current => current + 1), 5000)
    return () => window.clearInterval(timer)
  }, [])
  const event = eventRewards[slide % eventRewards.length]
  return <Link className="lobby-event-link" to="/events">
    <div className="lobby-event-window" aria-hidden="true">
      <div className="lobby-event-track" key={slide} data-scroll={slide > 0}>
        {slide > 0 && <Visual id={eventRewards[(slide - 1) % eventRewards.length].background} kind="lobby-event-art" />}
        <Visual id={event.background} kind="lobby-event-art" />
      </div>
    </div>
    <Visual id="event_border" kind="lobby-event-frame" />
    <strong>이벤트</strong>
    {claimable && <small>수령 가능</small>}
  </Link>
}

export function HomeScreen() {
  const p = useGame(state => state.save.progress)
  const admin = useGame(state => state.account === adminAccountId)
  const avatar = useGame(state => state.save.settings.profileAvatar ?? 'ian')
  const nickname = useGame(state => state.save.settings.nickname ?? '기록자')
  const featured = useGame(state => state.save.settings.featuredHero ?? 'ian')
  const updateSettings = useGame(state => state.settings)
  const mailClaimed = useGame(state => state.save.settings.welcomeMailClaimed === true)
  const claimMail = useGame(state => state.claimWelcomeMail)
  const claimAchievement = useGame(state => state.claimAchievement)
  const mailDialog = useRef<HTMLDialogElement>(null)
  const achievementsDialog = useRef<HTMLDialogElement>(null)
  const [achievementCategory, selectAchievementCategory] = useState<AchievementCategory>('stage')
  const [changing, showChoices] = useState(false)
  if (!p) return <Navigate to="/" replace />
  const active = featured
  const level = playerLevel(p)
  const chapterTitle = chapters[p.chapter]
  const storyPercent = p.flags[chapterFlags[p.chapter]] ? 100 : p.chapter === 0 ? 0 : 20 * ((story[p.nodeId].act ?? 1) - 1)
  const achievementOrder = { ready: 0, locked: 1, claimed: 2 }
  const achievementRows = achievements.map(item => ({ item, status: achievementStatus(p, item) }))
    .sort((a, b) => achievementOrder[a.status] - achievementOrder[b.status])
  const achievementPending = achievementRows[0]?.status === 'ready'
  const achievementComplete = achievementRows.filter(({ status }) => status !== 'locked').length
  const categoryRows = achievementRows.filter(({ item }) => item.category === achievementCategory)
  const categoryComplete = categoryRows.filter(({ status }) => status !== 'locked').length
  return <section className="lobby">
    <Visual id="lobby_background" kind="lobby-background" />
    <div className="lobby-top"><Link className="profile-trigger" to="/profile" aria-label="프로필"><ProfileAvatar id={avatar} /><span className="profile-trigger-details">
      <strong>{nickname}</strong>
      <small aria-label={'플레이어 레벨 ' + level}>Lv. {level}</small>
      <span className="profile-trigger-progress" aria-hidden="true"><span style={{ width: (level === maxPlayerLevel ? 100 : p.xp % xpPerLevel / xpPerLevel * 100) + '%' }} /></span>
    </span></Link>
      <div className="lobby-account-tools">
        <dl className="lobby-wallet" aria-label="보유 재화">
          <div><Visual id="currency_gold" kind="wallet-icon" glyph="골드" /><dt>골드</dt><dd>{admin ? '∞' : p.wallet.gold.toLocaleString('ko-KR')}</dd></div>
          <div><Visual id="currency_memory" kind="wallet-icon" glyph="기억" /><dt>기억 결정</dt><dd>{admin ? '∞' : p.wallet.memory.toLocaleString('ko-KR')}</dd></div>
        </dl>
        <button className="lobby-mail" type="button" aria-label={mailClaimed ? '우편함' : '우편함 · 미수령 보상'}
          data-pending={!mailClaimed} onClick={() => mailDialog.current?.showModal()}>
          <span aria-hidden="true">✉</span>
        </button>
        <button className="lobby-mail" type="button" aria-label={achievementPending ? '업적 · 미수령 보상' : '업적'}
          data-pending={achievementPending} onClick={() => achievementsDialog.current?.showModal()}>
          <span aria-hidden="true">♜</span>
        </button>
      </div>
    </div>
    <div className="lobby-body">
      <div className="hero-stage" style={portraitFraming(active)}>
        <Visual id={active + '_display'} kind="hero-full" />
        <div className="hero-caption">
          <button aria-expanded={changing} onClick={() => showChoices(!changing)}>교체</button>
        </div>
        {changing && <div className="hero-picker" role="group" aria-label="대표 캐릭터 선택">{rosterIds.map(id => {
          const locked = !isOwned(p, id)
          return <button key={id} disabled={locked} data-unowned={locked} aria-pressed={active === id}
            onClick={() => { updateSettings({ featuredHero: id }); showChoices(false) }}>
            <Visual id={id + '_thumb'} kind="roster-thumb" />{roster[id].name}{locked && <small>미획득</small>}
          </button>
        })}</div>}
      </div>
      <nav className="lobby-nav" aria-label="메인 화면">
        <Link className="story-tile" to="/chapters" aria-label={'스토리 · ' + chapterTitle}>
          <LobbyTileArt id="story" label="스토리" />
          <span className="lobby-story-title" aria-hidden="true">{chapterTitle}</span>
          <span className="lobby-story-progress" aria-hidden="true"><span style={{ width: storyPercent + '%' }} /></span>
        </Link>
        {lobbyTiles.map(({ id, label }) => <Link key={id} className="lobby-menu-tile" to={'/' + id} aria-label={label}>
          <LobbyTileArt id={id === 'wardrobe' ? 'shop' : id} label={label} />
        </Link>)}
      </nav>
    </div>
    <LobbyEventBanner claimable={eventRewards.some(event => eventStatus(p, event) === 'ready')} />
    <dialog ref={mailDialog} className="profile-picker panel lobby-mail-dialog" aria-label="우편함">
      <header><h2>우편함</h2><form method="dialog"><button autoFocus>닫기</button></form></header>
      <div className="lobby-mail-receipt">
        <Visual id="currency_memory" kind="wallet-icon" glyph="기억" />
        <strong>우편함 보상</strong>
        <span>기억 결정 {welcomeMailMemory.toLocaleString('ko-KR')}개</span>
        <button type="button" className="primary lobby-mail-claim" disabled={mailClaimed} onClick={claimMail}>
          {mailClaimed ? '수령 완료' : '수령'}
        </button>
      </div>
    </dialog>
    <dialog ref={achievementsDialog} className="profile-picker panel achievement-dialog" aria-label="업적">
      <header className="achievement-header">
        <div><p className="eyebrow">네메시스 기록 보관소</p><h2>업적</h2></div>
        <span className="achievement-total">달성 <strong>{achievementComplete} / {achievements.length}</strong></span>
        <form method="dialog"><button autoFocus>닫기</button></form>
      </header>
      <div className="achievement-layout">
        <nav className="achievement-categories" aria-label="업적 분류">
        {(Object.keys(achievementCategories) as AchievementCategory[]).map(category => {
          const entries = achievementRows.filter(({ item }) => item.category === category)
          const pending = entries.filter(({ status }) => status === 'ready').length
          const complete = entries.filter(({ status }) => status !== 'locked').length
          return <button key={category} type="button" aria-pressed={achievementCategory === category}
            onClick={() => selectAchievementCategory(category)}>
            <span className="achievement-category-seal" aria-hidden="true">{achievementSeals[category]}</span>
            <span>{achievementCategories[category]}<small>{complete} / {entries.length} 달성</small></span>
            {pending > 0 && <span className="achievement-pending" aria-label={`미수령 ${pending}개`}>{pending}</span>}
          </button>
        })}
        </nav>
        <section className="achievement-records" aria-label={achievementCategories[achievementCategory]}>
          <div className="achievement-records-heading">
            <h3>{achievementCategories[achievementCategory]}</h3>
            <progress aria-label="분류 달성률" max={categoryRows.length} value={categoryComplete} />
          </div>
          <ul key={achievementCategory}>{categoryRows.map(({ item, status }) => <li key={item.id} data-status={status}>
            <span className="achievement-record-seal" aria-hidden="true">{status === 'claimed' ? '✓' : achievementSeals[item.category]}</span>
            <div><strong>{item.title}</strong><p>{item.description}</p><RewardAmounts reward={item.reward} /></div>
            {status === 'ready'
              ? <button type="button" onClick={() => claimAchievement(item.id)}>수령</button>
              : <span className="achievement-record-status">{status === 'claimed' ? '수령 완료' : '미달성'}</span>}
          </li>)}</ul>
        </section>
      </div>
    </dialog>
  </section>
}

type Tab = '승급' | '카드 보기' | '스토리'

export function CharactersScreen() {
  const p = useGame(state => state.save.progress)
  const [id, select] = useState<RosterId>('ian')
  const [tab, setTab] = useState<Tab>()
  const changeParty = useGame(state => state.party)
  const promote = useGame(state => state.promote)
  const admin = useGame(state => state.account === adminAccountId)
  const fighting = useGame(state => state.battle?.result === 'playing')
  if (!p) return <Navigate to="/" replace />
  const hero = roster[id]
  const joined = isOwned(p, id)
  const encountered = !!hero.reveal && p.flags[hero.reveal] === true
  const info = joined ? '획득 완료' : encountered ? '미획득 · 조우 완료' : '미획득'
  const selected = p.party.some(member => member === id)
  const rank = p.promotions[id] ?? 0
  const stats = promotionStats(id, rank)
  const nextPromotion = promotionSteps[rank]
  const nextStats = promotionStats(id, rank + 1)
  const canAfford = !!nextPromotion && (admin || p.wallet.gold >= nextPromotion.gold)
  return <section className="roster-screen">
    <header className="roster-header"><Link to="/home">← 메인</Link><h1>캐릭터</h1></header>
    {!tab && <p className="party-line">파티 {p.party.length}/4 · {p.party.map(member => roster[member].name).join(' · ')}</p>}
    {tab ? <div className={'character-detail ' + (tab === '카드 보기' ? 'cards-tab' : '')}>
      <nav aria-label="캐릭터 상세" className="character-tabs">
        {(['승급', '카드 보기', '스토리'] as const).map(item => <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}
        <button onClick={() => setTab(undefined)}>← 캐릭터 목록</button>
      </nav>
      <div className="detail-figure" data-character={id} data-unowned={!joined} style={portraitFraming(id)}><Visual id={id + '_display'} kind="hero-full" /></div>
      {tab === '승급' && <article className="character-info panel menu-frame-panel" style={menuFrameStyle('panel')}>
        <p className="eyebrow">{recruitment[id]} · {elementInfo[hero.element].name} · {hero.role}</p><h2>{hero.name}</h2>
        <p className="character-effect"><strong>{characterEffects[id][0]}</strong>{characterEffects[id][1]}</p><p>{info}</p>
        {!joined && hero.acquisition.type === 'story' && <p className="muted">{id === 'sera' ? '프롤로그' : id === 'kain' ? '챕터 1 제2막' : '챕터 1 제4막'} 완료 보상</p>}
        {(joined || hero.acquisition.type === 'story') && <CharacterStats hero={hero} joined={joined} stats={stats} />}
        {joined && <div className="character-promotion">
          {nextPromotion ? <>
            <p className="promotion-target"><b>Lv.{stats.level} → Lv.{nextPromotion.level}</b></p>
            <p>공격력 +{nextStats.attack - stats.attack} · 방어력 +{nextStats.defense - stats.defense} · 생명력 +{nextStats.maxHp - stats.maxHp}</p>
            <div className="promotion-price">
              <Visual id="currency_gold" kind="promotion-gold-icon" />
              <strong>{nextPromotion.gold.toLocaleString('ko-KR')} 골드</strong>
            </div>
            <button className="primary event-claim" type="button" disabled={fighting || !canAfford} onClick={() => promote(id)}>승급하기</button>
            <p className="muted">보유 골드 <b>{admin ? '∞' : p.wallet.gold.toLocaleString('ko-KR')}</b></p>
            {!canAfford && <p className="muted">골드가 부족합니다.</p>}
          </> : <p role="status">최고 레벨 달성</p>}
        </div>}
        {joined && !selected && <button disabled={fighting || editParty(p, id, true) === p}
          onClick={() => changeParty(id, true)}>파티에 추가</button>}
      </article>}
      {tab === '스토리' && <article className="character-info panel menu-frame-panel" style={menuFrameStyle('panel')}><p className="eyebrow">인물 기록</p>{joined || encountered ? <><h2>{hero.storyTitle}</h2><p>{hero.story}</p></> : <p>스토리에서 만나면 기록이 공개됩니다.</p>}</article>}
      {tab === '카드 보기' && <CharacterCards key={id} id={id} collection={p.collection} />}
    </div> : <div className="roster-layout">
      <div className="roster-picker menu-frame-panel" style={menuFrameStyle('panel')} aria-label="캐릭터 목록">{rosterIds.map(item =>
        <button key={item} data-unowned={!isOwned(p, item)} aria-pressed={id === item} onClick={() => select(item)}>
          <span className="roster-icon-frame" data-element={roster[item].element}><Visual id={'roster_bg_' + roster[item].element} kind="roster-bg-art" /><Visual id={item + '_thumb'} kind="roster-thumb" /><Visual id={'roster_frame_' + roster[item].element} kind="roster-frame-art" /></span><strong>{roster[item].name} <span className="recruitment-label" data-recruitment={recruitment[item]}>{recruitment[item]}</span></strong><small>{elementInfo[roster[item].element].name} · {isOwned(p, item) ? '획득' : '미획득'}</small>
        </button>)}</div>
      <div className="detail-figure" data-character={id} data-unowned={!joined} style={portraitFraming(id)}><Visual id={id + '_display'} kind="hero-full" /></div>
      <button className="primary roster-detail-button" onClick={() => setTab('승급')}>상세 보기 →</button>
    </div>}
  </section>
}

function CharacterStats({ hero, joined, stats }: { hero: (typeof roster)[RosterId]; joined: boolean; stats: ReturnType<typeof promotionStats> }) {
  return <dl><dt>레벨</dt><dd>{joined ? stats.level : '—'}</dd>
    <dt>공격력</dt><dd>{hero.attack + stats.attack}</dd><dt>방어력</dt><dd>{hero.defense + stats.defense}</dd>
    <dt>생명력</dt><dd>{hero.maxHp + stats.maxHp}</dd></dl>
}

function CharacterCards({ id, collection }: { id: RosterId; collection: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, select] = useState<Card>()
  const owned = cardsByHero[id]
  return <div className="character-cards">
    {owned.length ? owned.map(card => <button className="card dossier-card" key={card.id} aria-label={card.name + ' 상세'}
      onClick={() => { select(card); dialog.current?.showModal() }}>
      <CardFace card={card} fullArt availability={collection.includes(card.id) ? '보유' : '미보유'} />
    </button>) : <p>공개된 카드가 없습니다.</p>}
    <dialog ref={dialog} className="panel card-dialog" aria-label="카드 상세">
      {selected && <div className="card dossier-card"><CardFace card={selected} fullArt availability={collection.includes(selected.id) ? '보유' : '미보유'} /></div>}
      <form method="dialog"><button autoFocus>닫기</button></form>
    </dialog>
  </div>
}
