import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { useGame } from './store'
import { Campaign } from './ui/Campaign'
import { ChapterSelectScreen, DeckScreen, FacilityScreen, SettingsScreen, TitleScreen } from './ui/Menus'
import { CharactersScreen, HomeScreen } from './ui/Home'
import { ProfileScreen } from './ui/Profile'
import { WeaponsScreen } from './ui/Weapons'
import { DrawScreen } from './ui/Draw'
import { EventsScreen } from './ui/Events'
import { Visual } from './ui/visuals'
import './style.css'
import './ui/home.css'

function App() {
  const { account, save, storage } = useGame()
  const location = useLocation()
  const immersive = ['/', '/home', '/profile', '/characters', '/weapons', '/shop', '/draw', '/events', '/play'].includes(location.pathname)
  const menuBackdrop = ['/profile', '/characters', '/weapons', '/shop', '/draw', '/events', '/deck', '/settings', '/chapters'].includes(location.pathname)
  if (storage === 'loading') return <main className="main"><p role="status">저장 기록을 불러오는 중입니다.</p></main>
  if (!account && location.pathname !== '/') return <Navigate to="/" replace />
  return <div className={menuBackdrop ? 'app menu-backdrop' : 'app'} data-reduced={save.settings.reducedMotion}>
    {menuBackdrop && <Visual id="menu_background" kind="menu-background" />}
    {!immersive && <header className="topbar"><Link to="/" className="brand">✦ <span>RE:MEMORY</span></Link>
      <nav aria-label="주 메뉴">
        {save.progress && <NavLink to="/home">메인</NavLink>}
        {save.progress && <NavLink to="/play">기록</NavLink>}
        {save.progress && <NavLink to="/weapons">무기 관리</NavLink>}
        <NavLink to="/chapters">챕터</NavLink><NavLink to="/settings">설정</NavLink>
      </nav>
    </header>}
    <main className={immersive ? 'main home' : 'main'}>
      {storage !== 'ok' && <p className="notice" role="status">{storage === 'invalid' ? '저장 기록을 읽을 수 없습니다. 새 게임으로 시작할 수 있습니다.' : '브라우저 저장소를 사용할 수 없습니다. 이 탭을 닫으면 진행이 사라질 수 있습니다.'}</p>}
      <Routes>
        <Route path="/" element={<TitleScreen />} />
        <Route path="/home" element={<HomeScreen />} />
        <Route path="/profile" element={<ProfileScreen />} />
        <Route path="/characters" element={<CharactersScreen />} />
        <Route path="/play" element={<div className="campaign-screen"><Link className="campaign-back" to="/home">← 메인</Link><Campaign /></div>} />
        <Route path="/weapons" element={<WeaponsScreen />} />
        <Route path="/shop" element={<FacilityScreen title="상점" pending />} />
        <Route path="/draw" element={<DrawScreen />} />
        <Route path="/events" element={<EventsScreen />} />
        <Route path="/deck" element={<DeckScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/chapters" element={<ChapterSelectScreen />} />
        <Route path="*" element={<TitleScreen />} />
      </Routes>
    </main>
  </div>
}

createRoot(document.getElementById('root')!).render(<HashRouter><App /></HashRouter>)
