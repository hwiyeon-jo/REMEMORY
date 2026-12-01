import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { outfitOwners, outfits } from '../data/outfits'
import type { OutfitOwner } from '../data/outfits'
import { roster } from '../data/roster'
import { isOwned } from '../game/progress'
import { useGame } from '../store'
import { Visual } from './visuals'

export function WardrobeScreen() {
  const save = useGame(state => state.save)
  const updateSettings = useGame(state => state.settings)
  const [selected, select] = useState<OutfitOwner>('ian')
  const progress = save.progress
  if (!progress) return <Navigate to="/" replace />
  const active = save.settings.activeOutfits ?? []
  const owned = isOwned(progress, selected)
  const outfit = outfits[selected]
  const equipped = active.includes(selected)

  return <section className="wardrobe-screen">
    <header className="roster-header"><Link to="/home">← 메인</Link><h1>의상실</h1></header>
    <div className="wardrobe-layout">
      <div className="wardrobe-preview" data-character={selected} aria-label={roster[selected].name + ' 의상 미리보기'}>
        <Visual id={outfit.assetId} kind="wardrobe-preview-art" />
      </div>
      <aside className="wardrobe-panel">
        <header className="wardrobe-catalog-heading"><h2>의상 목록</h2><span>{outfitOwners.length}벌</span></header>
        <div className="wardrobe-grid" aria-label="의상 목록">
          {outfitOwners.map(owner => <button key={owner} type="button" data-owner={owner} data-unowned={!isOwned(progress, owner)}
            aria-pressed={owner === selected} onClick={() => select(owner)}>
            <Visual id={outfits[owner].thumbnailId} kind="wardrobe-thumbnail" />
            <span className="wardrobe-outfit-caption"><strong>{outfits[owner].name}</strong><span>{roster[owner].name}</span></span>
            {active.includes(owner) && <small>착용 중</small>}
          </button>)}
        </div>
        <div className="wardrobe-selection">
          <h2>{roster[selected].name} · {outfit.name}</h2>
          <button type="button" className="primary" disabled={!owned} onClick={() => {
            const current = useGame.getState().save.settings.activeOutfits ?? []
            updateSettings({ activeOutfits: equipped ? current.filter(id => id !== selected) : [...current, selected] })
          }}>{!owned ? '캐릭터 획득 후 착용' : equipped ? '기본 의상으로 변경' : '착용하기'}</button>
        </div>
      </aside>
    </div>
  </section>
}
