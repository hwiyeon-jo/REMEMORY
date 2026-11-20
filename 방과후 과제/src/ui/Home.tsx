import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, Navigate } from 'react-router'
import { cardsByHero } from '../data/cards'
import { assetUrl } from '../data/assets'
import { recruitment, roster, rosterIds } from '../data/roster'
import type { RosterId } from '../data/roster'
import { chapters, story } from '../data/story'
import type { Card } from '../game/types'
import { editParty, isOwned, playerLevel, playerMilestones } from '../game/progress'
import { elementInfo } from '../game/elements'
import { eventRewards, eventStatus } from '../game/events'
import { useGame } from '../store'
import { ProfileAvatar } from './ProfileAvatar'
import { CardFace, Visual } from './visuals'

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
  { id: 'shop', label: '상점', pending: true },
]

function LobbyTileArt({ id, label }: { id: string; label: string }) {
  return <>
    <span className="lobby-tile-fallback" aria-hidden="true">{label}</span>
    <img className="lobby-tile-image" src={assetUrl('lobby_ui_' + id)} alt="" onError={event => { event.currentTarget.hidden = true }} />
  </>
}

export function HomeScreen() {
  const p = useGame(state => state.save.progress)
  const avatar = useGame(state => state.save.settings.profileAvatar ?? 'ian')
  const nickname = useGame(state => state.save.settings.nickname ?? '기록자')
  const featured = useGame(state => state.save.settings.featuredHero ?? 'ian')
  const updateSettings = useGame(state => state.settings)
  const [changing, showChoices] = useState(false)
  if (!p) return <Navigate to="/" replace />
  const active = featured
  const level = playerLevel(p)
  const chapterTitle = p.flags.clearedChapterOne ? '챕터 2 예고' : chapters[p.chapter]
  const storyPercent = p.flags.clearedChapterOne ? 100 : p.chapter === 0 ? 0 : 20 * (story[p.nodeId].act ?? 1)
  return <section className="lobby">
    <Visual id="lobby_background" kind="lobby-background" />
    <div className="lobby-top"><Link className="profile-trigger" to="/profile" aria-label="프로필"><ProfileAvatar id={avatar} /><span className="profile-trigger-details">
      <strong>{nickname}</strong>
      <small aria-label={'플레이어 레벨 ' + level}>Lv. {level}</small>
      <span className="profile-trigger-progress" aria-hidden="true"><span style={{ width: (level - 1) * 100 / playerMilestones.length + '%' }} /></span>
    </span></Link>
      <dl className="lobby-wallet" aria-label="보유 재화">
        <div><Visual id="currency_gold" kind="wallet-icon" glyph="골드" /><dt>골드</dt><dd>{p.wallet.gold.toLocaleString('ko-KR')}</dd></div>
        <div><Visual id="currency_memory" kind="wallet-icon" glyph="기억" /><dt>기억 결정</dt><dd>{p.wallet.memory.toLocaleString('ko-KR')}</dd></div>
      </dl>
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
        <Link className="story-tile" to="/play" aria-label={'스토리 · ' + chapterTitle}>
          <LobbyTileArt id="story" label="스토리" />
          <span className="lobby-story-title" aria-hidden="true">{chapterTitle}</span>
          <span className="lobby-story-progress" aria-hidden="true"><span style={{ width: storyPercent + '%' }} /></span>
        </Link>
        {lobbyTiles.map(({ id, label, pending }) => <Link key={id} to={'/' + id} aria-label={pending ? label + ' · 준비 중' : label}>
          <LobbyTileArt id={id} label={pending ? label + ' · 준비 중' : label} />
        </Link>)}
      </nav>
    </div>
    <Link className="lobby-event-link" to="/events">이벤트
      {eventRewards.some(event => eventStatus(p, event) === 'ready') && <span>수령 가능</span>}
    </Link>
  </section>
}

type Tab = '승급' | '카드 보기' | '스토리'

export function CharactersScreen() {
  const p = useGame(state => state.save.progress)
  const [id, select] = useState<RosterId>('ian')
  const [tab, setTab] = useState<Tab>()
  const changeParty = useGame(state => state.party)
  const fighting = useGame(state => state.battle?.result === 'playing')
  if (!p) return <Navigate to="/" replace />
  const hero = roster[id]
  const joined = isOwned(p, id)
  const encountered = !!hero.reveal && p.flags[hero.reveal] === true
  const info = joined ? '획득 완료' : encountered ? '미획득 · 조우 완료' : '미획득'
  const selected = p.party.some(member => member === id)
  return <section className="roster-screen">
    <header className="roster-header"><Link to="/home">← 메인</Link><h1>캐릭터</h1></header>
    {!tab && <p className="party-line">파티 {p.party.length}/4 · {p.party.map(member => roster[member].name).join(' · ')}</p>}
    {tab ? <div className={'character-detail ' + (tab === '카드 보기' ? 'cards-tab' : '')}>
      <nav aria-label="캐릭터 상세" className="character-tabs">
        {(['승급', '카드 보기', '스토리'] as const).map(item => <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}
        <button onClick={() => setTab(undefined)}>← 캐릭터 목록</button>
      </nav>
      <div className="detail-figure" data-character={id} data-unowned={!joined} style={portraitFraming(id)}><Visual id={id + '_display'} kind="hero-full" /></div>
      {tab === '승급' && <article className="character-info panel">
        <p className="eyebrow">{recruitment[id]} · {elementInfo[hero.element].name} · {hero.role}</p><h2>승급 준비 중</h2><p>{info}</p>
        {!joined && hero.acquisition.type === 'story' && <p className="muted">{id === 'sera' ? '프롤로그' : id === 'kain' ? '챕터 1 제2막' : '챕터 1 제4막'} 완료 보상</p>}
        {(joined || hero.acquisition.type === 'story') && <CharacterStats hero={hero} joined={joined} />}
        {joined && id !== 'ian' && <button disabled={fighting || editParty(p, id, !selected) === p}
          onClick={() => changeParty(id, !selected)}>{selected ? '파티에서 제외' : '파티에 추가'}</button>}
        {id === 'ian' && <p className="muted">메인 스토리 필수 편성</p>}
        <p className="muted">승급 재료와 강화 효과는 추후 공개됩니다.</p>
      </article>}
      {tab === '스토리' && <article className="character-info panel"><p className="eyebrow">인물 기록</p>{joined || encountered ? <><h2>{hero.storyTitle}</h2><p>{hero.story}</p></> : <p>스토리에서 만나면 기록이 공개됩니다.</p>}</article>}
      {tab === '카드 보기' && <CharacterCards key={id} id={id} collection={p.collection} />}
    </div> : <div className="roster-layout">
      <div className="roster-picker" aria-label="캐릭터 목록">{rosterIds.map(item =>
        <button key={item} data-unowned={!isOwned(p, item)} aria-pressed={id === item} onClick={() => select(item)}>
          <span className="roster-icon-frame"><Visual id={item + '_thumb'} kind="roster-thumb" /><Visual id={'roster_frame_' + roster[item].element} kind="roster-frame-art" /></span><strong>{roster[item].name} <span className="recruitment-label" data-recruitment={recruitment[item]}>{recruitment[item]}</span></strong><small>{elementInfo[roster[item].element].name} · {isOwned(p, item) ? '획득' : '미획득'}</small>
        </button>)}</div>
      <div className="detail-figure" data-character={id} data-unowned={!joined} style={portraitFraming(id)}><Visual id={id + '_display'} kind="hero-full" /></div>
      <button className="primary roster-detail-button" onClick={() => setTab('승급')}>상세 보기 →</button>
    </div>}
  </section>
}

function CharacterStats({ hero, joined }: { hero: (typeof roster)[RosterId]; joined: boolean }) {
  return <dl><dt>레벨</dt><dd>{joined ? '1' : '—'}</dd>
    <dt>공격력</dt><dd>{hero.attack}</dd><dt>방어력</dt><dd>{hero.defense}</dd>
    <dt>생명력</dt><dd>{hero.maxHp}</dd></dl>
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
