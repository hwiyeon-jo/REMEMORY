import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { roster, rosterIds } from '../data/roster'
import type { RosterId } from '../data/roster'
import { signatureWeapons } from '../data/weapons'
import { encounterSetup, formationOf, isOwned } from '../game/progress'
import { story } from '../data/story'
import type { FormationSlots } from '../game/progress'
import { useGame } from '../store'
import { menuFrameStyle, Visual } from './visuals'
import { gameAudio } from './audioManager'

const formationOrder = [2, 3, 0, 1]
type GearView = { owner: RosterId; weapon: RosterId }

export function DeckScreen() {
  const navigate = useNavigate()
  const saved = useGame(state => state.save.progress)
  const result = useGame(state => state.battle?.result)
  const inBattle = result === 'playing'
  const saveFormation = useGame(state => state.saveFormation)
  const startBattle = useGame(state => state.startBattle)
  const equipWeapon = useGame(state => state.equipWeapon)
  const [selected, select] = useState<RosterId | null>(null)
  const [draft, setDraft] = useState<{ source: FormationSlots; slots: FormationSlots }>()
  const [message, setMessage] = useState('')
  const [dragging, setDragging] = useState<RosterId | null>(null)
  const [gear, setGear] = useState<GearView>()
  if (!saved) return <Navigate to="/" replace />
  const original = formationOf(saved)
  const slots = draft && original.every((id, index) => id === draft.source[index]) ? draft.slots : original
  const count = slots.filter(Boolean).length
  const changed = slots.some((id, index) => id !== original[index])
  const node = story[saved.nodeId]
  const isTutorial = saved.nodeId === 'tutorial'
  const encounter = node.type === 'battle'
    ? encounterSetup({ ...saved, party: slots.filter((id): id is RosterId => id !== null) }, node)
    : null
  const guests = encounter?.party.filter(id => !slots.includes(id)) ?? []
  const displaySlots = [...slots]
  for (const guest of guests) displaySlots[displaySlots.indexOf(null)] = guest
  const activeGear = gear && slots.includes(gear.owner) ? gear : undefined
  const weapon = activeGear && signatureWeapons[activeGear.weapon]
  const weaponOwned = !!(activeGear && saved.summons.weapons[activeGear.weapon])
  const weaponEquipped = !!(activeGear && saved.equippedWeapons.includes(activeGear.weapon))

  function update(next: FormationSlots) {
    if (!saved || inBattle) return
    setDraft({ source: original, slots: next })
    setMessage('')
  }

  function place(id: RosterId, target: number) {
    if (!saved || inBattle || !isOwned(saved, id)) return
    const from = slots.indexOf(id)
    if (from !== target) {
      const next = [...slots]
      if (from >= 0) next[from] = next[target]
      next[target] = id
      update(next)
      gameAudio.play('party_assign')
    }
    select(null)
  }

  function dragProps(id: RosterId | null) {
    return {
      draggable: !!id && !inBattle,
      onDragStart(event: React.DragEvent) {
        if (!id) return
        event.dataTransfer.setData('text/plain', id)
        event.dataTransfer.effectAllowed = 'move'
        setDragging(id)
      },
      onDragEnd: () => setDragging(null),
    }
  }

  return <section className="formation-screen">
    <header className="roster-header"><Link to="/chapters">← 스토리</Link><h1>덱 편성</h1>
      {node.type === 'battle' && <p>{node.title}</p>}
    </header>
    <div className="formation-layout">
      <aside className="formation-list menu-frame-panel" style={menuFrameStyle('panel')} aria-label={activeGear ? '무기 목록' : '캐릭터 목록'}>
        {activeGear && weapon ? <>
          <header className="formation-gear-heading"><h2>무기 목록</h2><button type="button" onClick={() => setGear(undefined)}>캐릭터 목록</button></header>
          <div className="formation-gear-details menu-frame-equipment" style={menuFrameStyle('equipment')}>
            <h3>{weapon.name}</h3>
            <p>{roster[activeGear.weapon].name} 전용 · {weaponOwned ? '보유' : '미획득'} · {weapon.stat} +{weapon.bonus}</p>
            <p>{weapon.effect}</p>
            <button className="primary" type="button" disabled={inBattle || !weaponOwned || activeGear.owner !== activeGear.weapon}
              onClick={() => equipWeapon(activeGear.weapon, !weaponEquipped)}>
              {activeGear.owner !== activeGear.weapon ? roster[activeGear.owner].name + ' 장착 불가' : weaponEquipped ? '장착 해제' : '장착하기'}
            </button>
          </div>
          <div className="formation-roster formation-weapons">
            {rosterIds.map(owner => <button key={owner} type="button" className="menu-frame-equipment" style={menuFrameStyle('equipment')} data-unowned={!saved.summons.weapons[owner]}
              aria-pressed={owner === activeGear.weapon} onClick={() => setGear({ ...activeGear, weapon: owner })}>
              <Visual id={owner + '_weapon'} kind="formation-gear-art" glyph="◇" />
              <span>{signatureWeapons[owner].name}<small>{roster[owner].name} · {saved.equippedWeapons.includes(owner) ? '장착 중' : saved.summons.weapons[owner] ? '보유' : '미획득'}</small></span>
            </button>)}
          </div>
        </> : <>
        <h2>캐릭터 목록</h2>
        <div className="formation-roster">
          {rosterIds.map(id => {
            const owned = isOwned(saved, id)
            const guest = guests.includes(id)
            return <button key={id} type="button" data-unowned={!owned && !guest} data-guest={guest} disabled={!owned || inBattle}
              {...dragProps(owned ? id : null)} aria-pressed={selected === id} onClick={() => select(selected === id ? null : id)}>
              <span className="roster-icon-frame" data-element={roster[id].element}>
                <Visual id={'roster_bg_' + roster[id].element} kind="roster-bg-art" />
                <Visual id={id + '_thumb'} kind="roster-thumb" />
                <Visual id={'roster_frame_' + roster[id].element} kind="roster-frame-art" />
              </span>
              <span>{roster[id].name}<small>{guest ? '체험 동료' : !owned ? '미획득' : slots.includes(id) ? '편성 중' : '편성 가능'}</small></span>
            </button>
          })}
        </div>
        </>}
      </aside>
      <div className="formation-workspace menu-frame-panel" style={menuFrameStyle('panel')}>
        {isTutorial && <aside className="tutorial-hint" aria-label="프롤로그 덱 편성 안내">
          <strong>첫 전투 준비</strong>
          <span>편성한 동료의 카드가 자동으로 덱에 들어가요. 세라는 체험 동료로 함께 싸우고, 프롤로그를 마치면 정식으로 합류해요.</span>
        </aside>}
        {inBattle && <p>전투가 끝나면 편성을 수정할 수 있어요.</p>}
        <div className="formation-slots" aria-label="파티 편성 슬롯">
          {formationOrder.map(index => {
            const id = displaySlots[index]
            const guest = !!id && slots[index] === null
            return <div key={index} className="formation-seat" data-lower={index % 2 === 1}>
              <button className="formation-slot menu-frame-party" style={menuFrameStyle('party')} data-dragging={!!dragging} data-guest={guest} disabled={inBattle || guest} type="button"
                {...dragProps(guest ? null : id)}
                aria-label={(index + 1) + '번 자리 · ' + (id ? roster[id].name + (guest ? ' · 체험 동료' : '') : '빈 슬롯')}
                aria-pressed={!!id && id === selected} onClick={() => selected ? place(selected, index) : select(id)}
                onDragOver={event => { if (dragging && !inBattle) event.preventDefault() }}
                onDrop={event => {
                  event.preventDefault()
                  if (dragging && event.dataTransfer.getData('text/plain') === dragging) place(dragging, index)
                  setDragging(null)
                }}>
                <span className="formation-slot-number">{index + 1}</span>
                {id ? <><Visual id={id + '_display'} kind="formation-unit" />
                  <strong>{roster[id].name}{guest && <small>체험 동료</small>}</strong></> : <span>빈 슬롯</span>}
              </button>
              {id && !guest && <button className="formation-remove" type="button" aria-label={roster[id].name + ' 편성 해제'}
                disabled={count < 2 || inBattle} onClick={() => {
                  update(slots.map((member, i) => i === index ? null : member))
                  select(null)
                }}>×</button>}
            </div>
          })}
        </div>
        <div className="formation-gear-row" aria-label="파티 장비">
          {formationOrder.map(index => {
            const owner = slots[index]
            const equipped = !!(owner && saved.equippedWeapons.includes(owner))
            return <button key={index} className="formation-gear-card menu-frame-equipment" style={menuFrameStyle('equipment')} type="button" disabled={!owner}
              aria-pressed={!!owner && owner === activeGear?.owner}
              aria-label={owner ? roster[owner].name + ' 무기 슬롯' : (index + 1) + '번 무기 빈 슬롯'}
              onClick={() => owner && setGear({ owner, weapon: owner })}>
              <Visual id={owner && equipped ? owner + '_weapon' : ''} kind="formation-gear-art" glyph="◇" />
              <strong>{owner && equipped ? signatureWeapons[owner].name : owner ? roster[owner].name + ' 무기' : '빈 장비'}</strong>
              <small>{owner ? equipped ? '장착 중' : '미장착' : '—'}</small>
            </button>
          })}
        </div>
        <footer className="formation-footer">
          <div><span>파티 {count + guests.length}/4</span>{(message || result === 'defeat') &&
            <p role="status">{message || '전투 패배 · 편성을 바꾸고 다시 도전할 수 있어요.'}</p>}</div>
          <div className="formation-footer-actions">
          <button className="primary" type="button" disabled={inBattle || !changed} onClick={() => {
            const success = saveFormation(slots)
            if (success) setDraft(undefined)
            setMessage(success ? '편성을 저장했어요.' : '편성을 저장할 수 없어요.')
          }}>저장하기</button>
          {node.type === 'battle' && <button className="primary" type="button" disabled={!encounter || inBattle}
            onClick={() => {
              if (changed && !saveFormation(slots)) {
                setMessage('편성을 저장할 수 없어요.')
                return
              }
              startBattle()
              if (useGame.getState().battle?.result === 'playing') navigate('/play', { replace: true })
            }}>전투 시작하기</button>}
          </div>
        </footer>
      </div>
    </div>
  </section>
}
