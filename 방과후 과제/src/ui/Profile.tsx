import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { roster, rosterIds } from '../data/roster'
import type { RosterId } from '../data/roster'
import { isOwned, maxBioLength, maxPlayerLevel, playerLevel, xpPerLevel } from '../game/progress'
import { achievements, achievementStatus } from '../game/achievements'
import { chapterFlags } from '../data/story'
import type { ProfileHeroes } from '../game/progress'
import { useGame } from '../store'
import { ProfileAvatar } from './ProfileAvatar'
import { NicknameReset } from './Menus'
import { Visual } from './visuals'

type Picker = { type: 'avatar' } | { type: 'hero'; slot: number }

export function ProfileScreen() {
  const { settings, progress } = useGame(state => state.save)
  const updateSettings = useGame(state => state.settings)
  const logout = useGame(state => state.logout)
  const navigate = useNavigate()
  const [bio, setBio] = useState(settings.profileBio ?? '')
  const [picker, setPicker] = useState<Picker>()
  const dialog = useRef<HTMLDialogElement>(null)
  if (!progress) return <Navigate to="/" replace />

  const heroes: ProfileHeroes = settings.profileHeroes ?? [progress.party[0] ?? null, progress.party[1] ?? null, progress.party[2] ?? null]
  const avatar = settings.profileAvatar ?? 'ian'
  const level = playerLevel(progress)
  const achievementCount = achievements.filter(item => achievementStatus(progress, item) !== 'locked').length
  const characterCount = rosterIds.filter(id => isOwned(progress, id)).length
  const lastCleared = chapterFlags.reduce<number>((latest, flag, index) => progress.flags[flag] ? index : latest, -1)
  const cleared = lastCleared > 0 ? `챕터 ${lastCleared} 완료` : lastCleared === 0 ? '프롤로그 완료' : '진행 중'

  function openPicker(next: Picker) {
    setPicker(next)
    dialog.current?.showModal()
  }

  function pick(id: RosterId | null) {
    if (!progress || (id && !isOwned(progress, id))) return
    if (picker?.type === 'avatar' && id) updateSettings({ profileAvatar: id })
    if (picker?.type === 'hero') {
      const next: ProfileHeroes = [...heroes]
      const existing = id === null ? -1 : next.indexOf(id)
      if (existing >= 0) next[existing] = next[picker.slot]
      next[picker.slot] = id
      updateSettings({ profileHeroes: next })
    }
    dialog.current?.close()
  }

  return <section className="player-profile">
    <header className="roster-header"><Link to="/home">← 메인</Link><h1>프로필</h1></header>
    <div className="profile-layout">
      <aside className="profile-identity">
        <button className="profile-avatar-button" onClick={() => openPicker({ type: 'avatar' })} aria-label="프로필 아이콘 변경">
          <ProfileAvatar id={avatar} />
        </button>
        <span className="eyebrow">닉네임</span>
        <strong>{settings.nickname || '기록자'}</strong>
        <small>{level === maxPlayerLevel ? `Lv. ${level} MAX` : `Lv. ${level} · ${progress.xp % xpPerLevel}/${xpPerLevel} EXP`}</small>
        <form className="profile-bio" onSubmit={event => {
          event.preventDefault()
          const value = bio.trim()
          updateSettings({ profileBio: value })
          setBio(value)
        }}>
          <label htmlFor="profile-bio">자기소개</label>
          <textarea id="profile-bio" value={bio} onChange={event => setBio(event.target.value)}
            maxLength={maxBioLength} rows={3} placeholder="나를 소개해 주세요." />
          <div><small>{bio.length}/{maxBioLength}</small>
            <button type="submit" disabled={bio === (settings.profileBio ?? '')}>저장</button></div>
        </form>
        <div className="profile-settings actions"><Link to="/settings">설정 →</Link>
          <button type="button" onClick={() => { logout(); navigate('/', { replace: true }) }}>로그아웃</button>
          <NicknameReset />
        </div>
      </aside>
      <div className="profile-record">
        <div className="profile-heroes" aria-label="대표 캐릭터">
          {heroes.map((id, slot) => <button type="button" className="profile-hero" key={slot}
            onClick={() => openPicker({ type: 'hero', slot })}
            aria-label={'대표 영웅 ' + (slot + 1) + ': ' + (id ? roster[id].name : '빈 자리')}>
            <Visual id={id ? id + '_display' : ''} kind="profile-hero-art" />
            <strong>{id ? roster[id].name : '영웅 지정'}</strong>
          </button>)}
        </div>
        <dl className="profile-stats">
          <div><dt>업적 개수</dt><dd>{achievementCount} / {achievements.length}</dd></div>
          <div><dt>캐릭터 개수</dt><dd>{characterCount} / {rosterIds.length}</dd></div>
          <div><dt>로그인 일수</dt><dd>{settings.loginDays?.length ?? 0}일</dd></div>
          <div><dt>챕터 클리어 현황</dt><dd>{cleared}</dd></div>
        </dl>
      </div>
    </div>
    <dialog ref={dialog} className="profile-picker panel" aria-labelledby="profile-picker-title" onClose={() => setPicker(undefined)}>
      <header><h2 id="profile-picker-title">{picker?.type === 'hero' ? '대표 영웅 ' + (picker.slot + 1) + ' 선택' : '프로필 변경'}</h2>
        <form method="dialog"><button aria-label="닫기">×</button></form></header>
      {picker && <div className="profile-picker-grid">
        {rosterIds.map(id => {
          const locked = !isOwned(progress, id)
          return <button key={id} className="profile-choice" disabled={locked} data-unowned={locked}
            aria-pressed={id === (picker.type === 'avatar' ? avatar : heroes[picker.slot])} onClick={() => pick(id)}>
            <ProfileAvatar id={id} /><span>{roster[id].name}{locked && <small>미획득</small>}</span>
          </button>
        })}
      </div>}
      {picker?.type === 'hero' && <button className="profile-clear" onClick={() => pick(null)}>이 자리 비우기</button>}
    </dialog>
  </section>
}
