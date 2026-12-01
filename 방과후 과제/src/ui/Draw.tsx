import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { recruitment, roster } from '../data/roster'
import { signatureWeapons } from '../data/weapons'
import { elementInfo } from '../game/elements'
import { useGame } from '../store'
import { summonSounds } from './audioEvents'
import { gameAudio } from './audioManager'
import { adminAccountId } from '../game/accounts'
import { assetUrl } from '../data/assets'
import './summonCinematic.css'
import { Visual } from './visuals'
import { emptyPity, srPity, ssrPity, standardHeroes, summonCost, summonHistoryLimit } from '../game/summon'
import type { Banner, SummonCount, SummonResult } from '../game/summon'

const banners = [
  { title: '한정 1 뽑기', subtitle: roster.noah.storyTitle, owner: 'noah', weapon: false },
  { title: '한정 1 무기 뽑기', subtitle: roster.noah.storyTitle, owner: 'noah', weapon: true },
  { title: '한정 2 뽑기', subtitle: roster.erika.storyTitle, owner: 'erika', weapon: false },
  { title: '한정 2 무기 뽑기', subtitle: roster.erika.storyTitle, owner: 'erika', weapon: true },
  { title: '상시 뽑기', subtitle: '기록의 서고', owner: 'vera', weapon: false },
] as const

const pickupAsset = ({ owner, weapon }: (typeof banners)[number]) => 'pickup_' + owner + (weapon ? '_weapon' : '')
const historyDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'medium' })

function StandardEnsemble({ decorative = false }: { decorative?: boolean }) {
  return <>
    <Visual id="menu_background" kind="draw-standard-background" />
    <div className="draw-ensemble" role={decorative ? undefined : 'img'}
      aria-hidden={decorative} aria-label={decorative ? undefined : standardHeroes.map(id => roster[id].name).join(', ')}>
      {standardHeroes.map(id => <div key={id} className="draw-ensemble-member" data-character={id}>
        <Visual id={id + '_display'} kind="draw-ensemble-art" />
      </div>)}
    </div>
  </>
}

function ResultContent({ result }: { result: SummonResult }) {
  const character = result.rarity === 'SSR' && result.kind === 'character'
  return <>
    <strong>{result.rarity}</strong>
    <Visual id={result.rarity === 'SSR' ? result.owner + (result.kind === 'weapon' ? '_weapon' : '_display') : 'currency_gold'}
      kind={character ? 'summon-result-art summon-result-portrait' : 'summon-result-art'} />
    {result.rarity === 'SSR' ? <span>
      {result.kind === 'weapon' ? signatureWeapons[result.owner].name : roster[result.owner].name}
      {result.duplicate && (result.kind === 'character' ? ' · 중복 → 골드 ' + result.gold.toLocaleString('ko-KR') : ' · 추가 사본')}
    </span> : <span>골드 {result.gold.toLocaleString('ko-KR')}</span>}
  </>
}

export function DrawScreen() {
  const progress = useGame(state => state.save.progress)
  const admin = useGame(state => state.account === adminAccountId)
  const summon = useGame(state => state.summon)
  const inBattle = useGame(state => state.battle?.result === 'playing')
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<SummonResult[]>([])
  const [revealed, setRevealed] = useState(0)
  const [revealing, setRevealing] = useState(false)
  const reducedMotion = useGame(state => state.save.settings.reducedMotion)
  const currentResult = revealing ? results[revealed] : undefined
  const resultDialog = useRef<HTMLDialogElement>(null)
  const rulesDialog = useRef<HTMLDialogElement>(null)
  const historyDialog = useRef<HTMLDialogElement>(null)
  const featured = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!revealing || revealed >= results.length) return
    const reduced = reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const delay = reduced ? 220 : results.length === 1 ? 3400 : revealed === 0 ? 2200 : 1350
    const revealSound = window.setTimeout(() => {
      if (resultDialog.current?.open) summonSounds([results[revealed]], featured.current).forEach(sound => gameAudio.play(sound))
    }, delay * .58)
    const portal = revealed === 0 ? window.setTimeout(() => {
      if (resultDialog.current?.open) gameAudio.play('gacha_portal')
    }, 120) : undefined
    const timer = window.setTimeout(() => {
      if (!resultDialog.current?.open) return
      setRevealed(revealed + 1)
    }, delay)
    return () => { window.clearTimeout(portal); window.clearTimeout(timer); window.clearTimeout(revealSound) }
  }, [revealing, revealed, results, reducedMotion])
  if (!progress) return <Navigate to="/" replace />
  const banner = banners[index]
  const standard = banner.owner === 'vera'
  const pool: Banner = banner.owner === 'vera' ? { kind: 'standard' } :
    { kind: banner.weapon ? 'weapon' : 'character', featured: banner.owner }
  const pity = progress.summons.pity[pool.kind] ?? emptyPity
  const owner = banner.owner
  const character = roster[owner]
  const weapon = signatureWeapons[owner]
  const pull = (count: SummonCount) => {
    const outcome = summon(pool, count)
    if (outcome) {
      featured.current = pool.kind === 'standard' ? undefined : pool.featured
      gameAudio.play('gacha_start')
      setRevealed(0)
      setResults(outcome)
      setRevealing(true)
      resultDialog.current?.showModal()
    }
  }
  return <section className="draw-screen">
    <header className="draw-header roster-header">
      <Link to="/home">← 메인</Link><h1>뽑기</h1>
      <div className="draw-balance"><Visual id="currency_memory" kind="wallet-icon" />
        <span>기억 결정 <strong>{admin ? '∞' : progress.wallet.memory.toLocaleString('ko-KR')}</strong></span>
      </div>
    </header>
    <div className="draw-layout">
      <nav className="draw-navigation" aria-label="뽑기 목록">
        {banners.map((entry, item) =>
          <button key={entry.title} type="button" aria-pressed={index === item} onClick={() => setIndex(item)}
            data-pickup={recruitment[entry.owner] === '한정' ? entry.owner : undefined}
            data-standard={entry.owner === 'vera' || undefined}
            aria-label={recruitment[entry.owner] === '한정' ? roster[entry.owner].name + (entry.weapon ? ' 한정 무기' : ' 한정 캐릭') : entry.title}>
            {recruitment[entry.owner] === '한정' && <Visual id={pickupAsset(entry)} kind="draw-nav-art" />}
            {entry.owner === 'vera' && <>
              <StandardEnsemble decorative />
              <Visual id="event_scene_frame" kind="draw-standard-frame" />
            </>}
            <span>{recruitment[entry.owner] === '한정' ? (entry.weapon ? '한정 무기' : '한정 캐릭') : entry.title}</span>
          </button>
        )}
      </nav>
      <article className="draw-banner" data-element={standard ? undefined : character.element} data-standard={standard}
        data-pickup={standard ? undefined : owner} aria-label={banner.title}>
        {!standard && <>
          <Visual id={pickupAsset(banner)} kind="draw-pickup-art" />
          <Visual id={'roster_frame_' + character.element} kind="draw-pickup-frame" />
        </>}
        {standard && <>
          <StandardEnsemble />
          <Visual id="event_scene_frame" kind="event-scene-frame" />
        </>}
        <div className="draw-description">
          {standard ? <>
            <p className="eyebrow">{banner.title}</p>
            <h2>{banner.subtitle}</h2>
            <p>{standardHeroes.map(id => roster[id].name).join(' · ')}</p>
          </> : <>
            <p className="eyebrow">{banner.subtitle} · {elementInfo[character.element].name}</p>
            <h2>{banner.weapon ? weapon.name : character.name}</h2>
            <p>{banner.weapon ? character.name + ' 전용 무기' : character.role}</p>
          </>}
        </div>
        <div className="draw-controls">
          <div className="draw-pity"><span>SR 이상까지 최대 {srPity - pity.sinceSr}회</span>
            <span>SSR까지 최대 {ssrPity - pity.sinceSsr}회</span>
            {pity.guaranteed && <strong>다음 SSR 픽업 확정</strong>}
          </div>
          <div className="draw-action-row">
            <div className="draw-footer">
              <button type="button" onClick={() => historyDialog.current?.showModal()}>뽑기 기록</button>
              <button type="button" onClick={() => rulesDialog.current?.showModal()}>확률 안내</button>
            </div>
            <div className="draw-pull-buttons">
              {([1, 5] as const).map(count => <button type="button" key={count}
                aria-label={count + '회 뽑기 · 기억 결정 ' + count * summonCost}
                disabled={inBattle || progress.wallet.memory < count * summonCost} onClick={() => pull(count)}>
                <Visual id={'draw_button_' + count} kind="draw-pull-art" />
                <strong className="draw-pull-fallback">{count}회 뽑기</strong>
              </button>)}
            </div>
          </div>
          {inBattle && <p className="draw-status">전투가 끝난 뒤 뽑을 수 있어요.</p>}
        </div>
      </article>
    </div>
    <dialog ref={resultDialog} className="profile-picker panel summon-reveal" aria-label="뽑기 결과" data-cinematic={Boolean(currentResult)} data-reduced={reducedMotion} onClose={() => setRevealing(false)}>
      {currentResult && <div className="summon-cinematic" key={revealed} data-rarity={currentResult.rarity} data-opening={revealed === 0} data-single={results.length === 1}>
        <div className="summon-memory-camera">
        <div className="summon-memory-subject">
          <div className="summon-reward-art" style={{ backgroundImage: 'url("' + assetUrl('summon_opened') + '")' }} aria-hidden="true" />
          <ResultContent result={currentResult} />
        </div>
        <div className="summon-memory-half summon-memory-left" style={{ backgroundImage: 'url("' + assetUrl('summon_sealed') + '")' }} />
        <div className="summon-memory-half summon-memory-right" style={{ backgroundImage: 'url("' + assetUrl('summon_sealed') + '")' }} />
        <div className="summon-memory-cut" aria-hidden="true" />
        </div>
        <div className="summon-memory-blade" aria-hidden="true"><Visual id="battle_card_back" kind="summon-reveal-back-art" glyph="♠" /></div>
        <div className="summon-cinematic-bars" aria-hidden="true" />
      </div>}
      <div className="summon-reward-summary">
      <ol className="summon-reveal-cards" data-single={results.length === 1}>{results.map((result, i) => {
        const opened = i < revealed
        return <li key={i} data-open={opened} data-rarity={opened ? result.rarity : undefined} aria-label={opened ? undefined : `${i + 1}번째 미공개 카드`}>
          <div className="summon-reveal-flip">
            <div className="summon-reveal-back" aria-hidden="true"><Visual id="battle_card_back" kind="summon-reveal-back-art" glyph="♠" /></div>
            <div className="summon-reveal-front" aria-hidden={!opened}
              style={{ backgroundImage: 'linear-gradient(#11142138, #101525b8), url("' + assetUrl('summon_opened') + '")' }}><ResultContent result={result} /></div>
          </div>
        </li>
      })}</ol>
      </div>
      <div className="actions">
        {revealed < results.length ? <button type="button" onClick={() => {
          setRevealing(false)
          summonSounds(results.slice(revealed), featured.current, false).forEach(sound => gameAudio.play(sound))
          setRevealed(results.length)
        }}>모두 공개</button>
          : <form method="dialog"><button>확인</button></form>}
      </div>
    </dialog>
    <dialog ref={historyDialog} className="profile-picker panel summon-history" aria-label="뽑기 기록">
      <header><h2>뽑기 기록</h2><form method="dialog"><button autoFocus>닫기</button></form></header>
      {progress.summons.history.length ? <>
        <p className="muted">최근 {summonHistoryLimit}회까지 표시돼요.</p>
        <ol className="summon-results">{progress.summons.history.map(({ at, banner, result }, i) =>
          <li key={i} data-rarity={result.rarity}>
            <ResultContent result={result} />
            <small>{banner.kind === 'standard' ? '상시 뽑기' :
              roster[banner.featured].name + (banner.kind === 'weapon' ? ' 한정 무기' : ' 한정 캐릭')}
              {' · '}<time dateTime={new Date(at).toISOString()}>{historyDate.format(at)}</time>
            </small>
          </li>)}</ol>
      </> : <p>아직 뽑기 기록이 없어요.</p>}
    </dialog>
    <dialog ref={rulesDialog} className="profile-picker panel" aria-label="소환 확률과 천장">
      <h2>소환 확률과 천장</h2>
      <ul>
        <li>1회 뽑기는 기억 결정 {summonCost}개, 5회 뽑기는 {summonCost * 5}개를 사용해요.</li>
        <li>기본 확률은 SSR 1%, SR 9%, R 90%예요.</li>
        <li>최대 10회 안에 SR 이상, 최대 70회 안에 SSR이 나와요. SSR도 SR 이상 보장에 포함돼요.</li>
        <li>한정 배너에서 SSR이 나오면 픽업 확률은 50%예요. 픽업에 실패하면 다음 SSR은 픽업 확정이며, 최대 140회 안에 획득해요.</li>
        <li>한정 캐릭터, 한정 무기, 상시의 천장은 각각 별도로 저장돼요. 같은 계열의 배너를 바꿔도 횟수와 픽업 확정 상태가 유지돼요.</li>
        <li>픽업 실패 시 같은 종류의 상시 캐릭터 또는 전용 무기 4종 중 하나가 나와요. 상시 배너의 SSR은 상시 캐릭터 4종이에요.</li>
        <li>R은 골드 100, SR은 골드 500을 지급해요. 중복 SSR 캐릭터는 골드 1,500으로 전환되고, 중복 무기는 사본으로 보관돼요.</li>
      </ul>
      <form method="dialog"><button>닫기</button></form>
    </dialog>
  </section>
}

