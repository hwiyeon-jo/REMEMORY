import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { assetUrl } from '../data/assets'
import { chapterFlags, chapters, chapterStarts, story } from '../data/story'
import { roster } from '../data/roster'
import { adminAccountId } from '../game/accounts'
import { maxNicknameLength } from '../game/progress'
import { useGame } from '../store'
import { Visual } from './visuals'
import { AudioSettingsPanel } from './AudioSystem'
import { gameAudio } from './audioManager'

const chapterCast = [
  ['sera', 'ian'],
  ['kain', 'lea', 'adel', 'lucia'],
  ['noah', 'garen', 'edwin', 'elise', 'moira'],
  ['vera', 'mia', 'rivea', 'sion', 'sera'],
  ['erika', 'kain', 'adel', 'lucia'],
  ['ian', 'lea', 'sera', 'kain', 'erika'],
] as const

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
  const [registrationComplete, setRegistrationComplete] = useState(false)
  const motion = phase === 'loading' || phase === 'playing'

  useEffect(() => {
    if (phase !== 'playing') return
    gameAudio.play('dimension_rift')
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
    gameAudio.play('title_reveal')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    setError('')
    setRegistrationComplete(false)
    setPending(true)
    try {
      await authenticate({
        mode, importLegacy: mode === 'register' && importLegacy,
        username: String(fields.get('username') ?? ''), password: String(fields.get('password') ?? ''),
        nickname: String(fields.get('nickname') ?? ''),
      })
      if (mode === 'register') {
        setRegistrationComplete(true)
        setMode('login')
        return
      }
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
    {phase === 'ready' && <button className="start-hitbox" aria-label="RE:MEMORY 시작" onClick={() => {
      if (account) start(save.settings.reducedMotion)
      else setPhase('account')
    }} />}
    {phase === 'account' && <div className="nickname-overlay">
      <form className="nickname-form account-form" onSubmit={submit}>
        <header><p>RE:MEMORY</p><h1>{mode === 'login' ? '로그인' : '회원가입'}</h1></header>
        <div className="account-switch" role="group" aria-label="계정 메뉴">
          <button type="button" disabled={pending} aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError('') }}>로그인</button>
          <button type="button" disabled={pending} aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError(''); setRegistrationComplete(false) }}>회원가입</button>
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
            required={!importLegacy || !legacyNickname} placeholder="닉네임 입력" />
          {legacyAvailable && <label className="legacy-choice"><input type="checkbox" checked={importLegacy}
            onChange={event => setImportLegacy(event.target.checked)} /> 기존 진행 이어가기</label>}
        </>}
        {registrationComplete && <p role="status">회원가입이 완료됐어요. 비밀번호를 입력해 로그인해 주세요.</p>}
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

export function SettingsScreen() {
  const { save, settings, reset } = useGame()
  const navigate = useNavigate()
  return <section className="panel narrow">
    <h1>설정</h1>
    <label>텍스트 출력 속도 <select value={save.settings.speed} onChange={event => settings({ speed: event.target.value as typeof save.settings.speed })}>
      <option value="normal">보통</option><option value="fast">빠르게</option><option value="instant">즉시</option>
    </select></label>
    <label>애니메이션 감소 <input type="checkbox" checked={save.settings.reducedMotion} onChange={event => settings({ reducedMotion: event.target.checked })} /></label>
    <AudioSettingsPanel />
    <div className="actions"><NicknameReset />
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
  const admin = useGame(state => state.account === adminAccountId)
  const openAdminStory = useGame(state => state.openAdminStory)
  const gallery = useRef<HTMLOListElement>(null)
  const moveGallery = (direction: number) => {
    const list = gallery.current
    if (!list) return
    const first = list.children[0]
    const second = list.children[1]
    if (!first || !second) return
    list.scrollBy({ left: direction * (second.getBoundingClientRect().left - first.getBoundingClientRect().left) })
  }
  return <section className="chapter-gallery">
    <header className="chapter-gallery-heading">
      <Link to="/home">← 메인</Link>
      <h1>스토리</h1>
    </header>
    <ol className="chapter-gallery-track" ref={gallery} aria-label="스토리 챕터">{chapters.map((name, index) => {
      const [lead, ...companions] = chapterCast[index]
      const cleared = p?.flags[chapterFlags[index]]
      const current = !!p && index === p.chapter && p.nodeId !== 'ending'
      const state = cleared ? '완료' : current ? '진행 중' : '잠김'
      const entry = p && story[p.nodeId].type === 'battle' ? '/play?intro=1' : '/play'
      const label = <>
        <span className="chapter-memory-shard" aria-hidden="true">
          <Visual id={lead + '_display'} kind="chapter-memory-portrait" baseArt />
        </span>
        <span className="chapter-memory-caption">
          <span>{index ? '챕터 ' + index : '프롤로그'} <span className="chapter-memory-status">{state}</span></span>
          <strong>{name}</strong>
          <span className="chapter-memory-cast">
            <span className="chapter-memory-lead">{roster[lead].name}</span>
            {companions.map(id => <span key={id} className="chapter-memory-companion" title={roster[id].name}>
              <Visual id={id + '_thumb'} kind="chapter-memory-companion-art" baseArt />
              <span>{roster[id].name}</span>
            </span>)}
          </span>
        </span>
      </>
      return <li key={name} data-locked={!cleared && !current && !admin}>
        {current ? <Link className="chapter-memory" to={entry}>{label}</Link>
          : admin ? <Link className="chapter-memory" to="/play" onClick={() => openAdminStory(chapterStarts[index])}>{label}</Link>
          : <div className="chapter-memory">{label}</div>}
        {admin && current && <Link className="chapter-replay" to="/play"
          onClick={() => openAdminStory(chapterStarts[index])}>다시 보기</Link>}
      </li>
    })}</ol>
    <div className="chapter-gallery-controls" role="group" aria-label="챕터 탐색">
      <button type="button" onClick={() => moveGallery(-1)} aria-label="이전 챕터 목록">←</button>
      <button type="button" onClick={() => moveGallery(1)} aria-label="다음 챕터 목록">→</button>
    </div>
    {p?.flags.clearedChapterFive && p.nodeId === 'ending' && <Link to="/play">엔딩 다시 보기 →</Link>}
    {admin && <details className="chapter-test-list">
      <summary>전투 테스트</summary>
      <ul>{Object.entries(story).map(([id, node]) => node.type === 'battle' && <li key={id}>
        <Link to="/play" onClick={() => openAdminStory(id)}>{node.title}</Link>
      </li>)}</ul>
    </details>}
  </section>
}
