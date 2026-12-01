import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { useGame } from './store'
import { story } from './data/story'
import { BattleLeadIn, Campaign } from './ui/Campaign'
import { ChapterSelectScreen, SettingsScreen, TitleScreen } from './ui/Menus'
import { DeckScreen } from './ui/Deck'
import { CharactersScreen, HomeScreen } from './ui/Home'
import { ProfileScreen } from './ui/Profile'
import { WeaponsScreen } from './ui/Weapons'
import { DrawScreen } from './ui/Draw'
import { EventsScreen } from './ui/Events'
import { WardrobeScreen } from './ui/Wardrobe'
import { Visual } from './ui/visuals'
import { AudioSystem } from './ui/AudioSystem'
import './style.css'
import './ui/home.css'

function CampaignRoute() {
  const { search } = useLocation()
  const nodeId = useGame(game => game.save.progress?.nodeId)
  const battle = useGame(game => game.battle)
  const inEncounter = !!nodeId && story[nodeId].type === 'battle'
  if (inEncounter && !battle && new URLSearchParams(search).get('intro') === '1') {
    return <div className="campaign-screen">
      <Link className="campaign-back" to="/chapters">← 스토리 목록</Link>
      <BattleLeadIn />
    </div>
  }
  if (inEncounter && !battle) return <Navigate to="/deck" replace />
  return <div className="campaign-screen">
    {!inEncounter && (!nodeId || story[nodeId].type !== 'reward') && <Link className="campaign-back" to="/chapters">← 스토리 목록</Link>}
    <Campaign />
  </div>
}

function App() {
  const { account, save, storage } = useGame()
  const location = useLocation()
  const immersive = ['/', '/home', '/profile', '/characters', '/weapons', '/wardrobe', '/shop', '/draw', '/events', '/play', '/deck', '/chapters'].includes(location.pathname)
  const menuBackdrop = ['/profile', '/characters', '/weapons', '/wardrobe', '/draw', '/events', '/deck', '/settings', '/chapters'].includes(location.pathname)
  const roomBackground =
    location.pathname === '/weapons' ? 'weapon_room_background' :
    location.pathname === '/draw' ? 'draw_room_background' :
    location.pathname === '/wardrobe' ? 'wardrobe_room_background' : 'menu_background'
  if (storage === 'loading') return <main className="main"><p role="status">저장 기록을 불러오는 중입니다.</p></main>
  if (!account && location.pathname !== '/') return <Navigate to="/" replace />
  return <div className={menuBackdrop ? 'app menu-backdrop' : 'app'} data-reduced={save.settings.reducedMotion}>
    {menuBackdrop && <Visual id={roomBackground} kind="menu-background" />}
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
        <Route path="/play" element={<CampaignRoute />} />
        <Route path="/weapons" element={<WeaponsScreen />} />
        <Route path="/wardrobe" element={<WardrobeScreen />} />
        <Route path="/shop" element={<Navigate to="/wardrobe" replace />} />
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

createRoot(document.getElementById('root')!).render(<HashRouter><AudioSystem /><App /></HashRouter>)
