import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { assetUrl } from '../data/assets'
import { heroes } from '../data/actors'
import { cardById, maxCardsPerHero, maxDeck } from '../data/cards'
import { chapters } from '../data/story'
import { copies, editDeck, maxNicknameLength } from '../game/progress'
import { useGame } from '../store'
import { CardFace } from './visuals'

const portalDurationMs = 1290

export function TitleScreen() {
  const { account, save, newGame, abandonBattle, authenticate, legacyAvailable, legacyNickname } = useGame()
  const navigate = useNavigate()
  const [phase, setPhase] = useState<'ready' | 'account' | 'loading' | 'playing' | 'complete'>('ready')
  const [stillFailed, setStillFailed] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>(legacyAvailable ? 'register' : 'login')
  const [importLegacy, setImportLegacy] = useState(legacyAvailable)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const motion = phase === 'loading' || phase === 'playing'

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = window.setTimeout(() => setPhase('complete'), portalDurationMs)
    return () => window.clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'complete') return
    if (save.progress) abandonBattle()
    else newGame()
    navigate('/home')
  }, [phase, save.progress, abandonBattle, newGame, navigate])

  function start(reducedMotion: boolean) {
    const reduced = reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setPhase(reduced ? 'complete' : 'loading')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    setError('')
    setPending(true)
    try {
      await authenticate({
        mode, importLegacy: mode === 'register' && importLegacy,
        username: String(fields.get('username') ?? ''), password: String(fields.get('password') ?? ''),
        nickname: String(fields.get('nickname') ?? ''),
      })
      start(useGame.getState().save.settings.reducedMotion)
    } catch (failure) {
      setError(failure instanceof Error && !(failure instanceof DOMException) ? failure.message : '브라우저에서 계정 저장소를 사용할 수 없습니다.')
    } finally {
      setPending(false)
    }
  }

  return <section className="start-screen">
    {!stillFailed && <img className="start-art" src={assetUrl('start_still')} alt="" onError={() => setStillFailed(true)} />}
    {stillFailed && <h1 className="start-title">RE:MEMORY</h1>}
    {phase === 'ready' && <button className="start-hitbox" aria-label="RE:MEMORY 시작" onClick={() => account ? start(save.settings.reducedMotion) : setPhase('account')} />}
    {phase === 'account' && <div className="nickname-overlay">
      <form className="nickname-form panel" onSubmit={submit}>
        <div className="actions">
          <button type="button" disabled={pending} aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError('') }}>로그인</button>
          <button type="button" disabled={pending} aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError('') }}>회원가입</button>
        </div>
        <small>계정과 진행 기록은 이 브라우저에 저장됩니다.</small>
        <label htmlFor="account-username">아이디</label>
        <input id="account-username" name="username" autoFocus autoComplete="username" required maxLength={24} />
        <label htmlFor="account-password">비밀번호</label>
        <input key={mode} id="account-password" name="password" type="password" required maxLength={128}
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
        {mode === 'register' && <>
          <label htmlFor="start-nickname">닉네임</label>
          <input id="start-nickname" name="nickname" autoComplete="nickname" maxLength={maxNicknameLength}
            required={!importLegacy || !legacyNickname} placeholder={importLegacy ? legacyNickname : undefined} />
          {legacyAvailable && <label className="legacy-choice"><input type="checkbox" checked={importLegacy}
            onChange={event => setImportLegacy(event.target.checked)} /> 기존 진행 이어가기</label>}
        </>}
        {error && <p role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={pending}>{pending ? '기록 확인 중…' : mode === 'login' ? '로그인하고 계속' : '계정 만들기'}</button>
      </form>
    </div>}
    {motion && <img className="start-art start-motion" src={assetUrl('start_portal')} alt=""
      data-playing={phase === 'playing'} onLoad={() => setPhase('playing')} onError={() => setPhase('complete')} />}
  </section>
}
export function FacilityScreen({ title, pending = false }: { title: string; pending?: boolean }) {
  return <section className="weapon-screen">
    <div className="battle-heading"><h1>{title}</h1><Link to="/home">메인으로 돌아가기 →</Link></div>
    {pending && <p>준비 중</p>}
  </section>
}

export function DeckScreen() {
  const { save, deck, battle } = useGame()
  const [selection, select] = useState<string>()
  const p = save.progress
  if (!p) return <section className="panel"><h1>덱 관리</h1><p>새 게임을 시작하면 카드 보관함이 열립니다.</p><Link to="/">타이틀</Link></section>
  const entries = [...new Set(p.collection)]
  const current = cardById[selection ?? entries[0]]
  const inBattle = battle?.result === 'playing'
  return <section className="panel deck-screen">
    <div className="battle-heading"><div><p className="eyebrow">카드 보관함</p><h1>덱 관리</h1></div><Link to="/play">게임으로 돌아가기 →</Link></div>
    <p>현재 덱 <strong>{p.deck.length}</strong>장 · 최대 {maxDeck}장 · 캐릭터당 최대 {maxCardsPerHero}장</p>
    {inBattle && <p>전투가 끝나면 덱을 편집할 수 있습니다.</p>}
    <div className="deck-columns">
      <div><h2>보유 카드</h2><div className="deck-list">{entries.map(id => {
        return <div key={id}>
        <button className="deck-entry" aria-pressed={current.id === id} onClick={() => select(id)}>{cardById[id].name}<span>{copies(p.deck, id)} / {copies(p.collection, id)}</span></button>
        <button aria-label={cardById[id].name + ' 추가'} disabled={inBattle || editDeck(p, id, true) === p} onClick={() => deck(id, true)}>＋</button>
      </div>})}</div></div>
      <div><h2>현재 덱</h2><div className="deck-list">{[...new Set(p.deck)].map(id => <div key={id}>
        <button className="deck-entry" onClick={() => select(id)}>{cardById[id].name}<span>×{copies(p.deck, id)}</span></button>
        <button aria-label={cardById[id].name + ' 제거'} disabled={inBattle || editDeck(p, id, false) === p} onClick={() => deck(id, false)}>−</button>
      </div>)}</div></div>
      <div><h2>카드 상세</h2><div className="card detail"><CardFace card={current} /></div><p>소유자 · {current.ownerId ? heroes[current.ownerId].name : '없음'}</p></div>
    </div>
  </section>
}

export function SettingsScreen() {
  const { save, settings, reset, logout } = useGame()
  const navigate = useNavigate()
  return <section className="panel narrow">
    <h1>설정</h1>
    <label>텍스트 출력 속도 <select value={save.settings.speed} onChange={event => settings({ speed: event.target.value as typeof save.settings.speed })}>
      <option value="normal">보통</option><option value="fast">빠르게</option><option value="instant">즉시</option>
    </select></label>
    <label>애니메이션 감소 <input type="checkbox" checked={save.settings.reducedMotion} onChange={event => settings({ reducedMotion: event.target.checked })} /></label>
    <label>사운드 볼륨 (오디오 연결 예정) <input type="range" min="0" max="100" value={save.settings.volume} onChange={event => settings({ volume: event.target.valueAsNumber })}/><output>{save.settings.volume}%</output></label>
    <div className="actions"><NicknameReset /><button onClick={() => { logout(); navigate('/', { replace: true }) }}>로그아웃</button>
      <button onClick={() => { if (window.confirm('저장된 진행과 설정을 초기화할까요?')) { reset(); navigate('/') } }}>세이브 초기화</button>
      <Link to={save.progress ? '/home' : '/'}>돌아가기</Link></div>
  </section>
}

export function NicknameReset() {
  const { save, settings } = useGame()
  const dialog = useRef<HTMLDialogElement>(null)
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState(false)
  return <>
    <button type="button" onClick={() => { setNickname(save.settings.nickname ?? ''); setError(false); dialog.current?.showModal() }}>닉네임 재설정</button>
    <dialog ref={dialog} className="profile-picker panel" aria-label="닉네임 재설정">
      <form className="nickname-form" onSubmit={event => {
        event.preventDefault()
        const name = nickname.trim()
        if (!name) { setError(true); return }
        settings({ nickname: name })
        dialog.current?.close()
      }}>
        <label>새 닉네임 <input autoFocus value={nickname} maxLength={maxNicknameLength} aria-invalid={error}
          onChange={event => { setNickname(event.target.value); setError(false) }} /></label>
        {error && <p role="alert">닉네임을 입력해 주세요.</p>}
        <div className="actions"><button type="button" onClick={() => dialog.current?.close()}>취소</button>
          <button type="submit" className="primary">저장</button></div>
      </form>
    </dialog>
  </>
}

export function ChapterSelectScreen() {
  const p = useGame(state => state.save.progress)
  return <section className="panel narrow">
    <p className="eyebrow">네메시스 기록 보관소</p><h1>챕터</h1>
    <ol className="chapters">{chapters.map((name, index) => {
      const cleared = index === 0 ? p?.chapter === 1 : index === 1 && p?.flags.clearedChapterOne
      const current = !!p && index === p.chapter && !cleared
      const state = cleared ? '완료' : current ? '진행 중' : index === 2 && p?.flags.clearedChapterOne ? '예고 공개 · 개발 예정' : index > 1 ? '잠김 · 개발 예정' : '잠김'
      return <li key={name}><div><span className="muted">{index ? '챕터 ' + index : '프롤로그'}</span><strong>{name}</strong></div>
        {current ? <Link to="/play">계속 →</Link> : <span>{state}</span>}</li>
    })}</ol>
    {p?.flags.clearedChapterOne && <Link to="/play">챕터 2 예고 다시 보기 →</Link>}
  </section>
}
