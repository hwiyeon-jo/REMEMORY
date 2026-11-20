import { useState } from 'react'
import { roster } from '../data/roster'
import { slotNames } from '../data/cards'
import { assetUrl } from '../data/assets'
import type { Card, Unit } from '../game/types'
import { elementInfo } from '../game/elements'
import { statusNames } from '../game/battle'
import type { Status } from '../game/types'

const glyphs: Record<string, string> = {
  ian_portrait: '◈', sera_portrait: '✦', kain_portrait: '✕',
  enemy_failure: '◬', enemy_resident: '◌', enemy_patient: '◔', enemy_eater: '◇', enemy_mother: '♜',
  공격: '✕', 방어: '◇', 지원: '✦', 전술: '◈', 특수: '✶', 저주: '◬',
}

export function Visual({ id, kind, glyph }: { id: string; kind: string; glyph?: string }) {
  return <VisualImage key={id} id={id} kind={kind} glyph={glyph} />
}

function VisualImage({ id, kind, glyph }: { id: string; kind: string; glyph?: string }) {
  const [failed, setFailed] = useState(false)
  const url = assetUrl(id)
  return <div className={'visual ' + kind} aria-hidden="true">
    {url && !failed ? <img src={url} alt="" onError={() => setFailed(true)} /> : <span>{glyphs[glyph ?? id] ?? '✧'}</span>}
  </div>
}

const elementGlyph = { ECHO: '◈', REVERIE: '✦', JUDGMENT: '⚔', DISTORTION: '◉' }

export function CardFace({ card, cost = card.cost, fullArt = false, availability }: {
  card: Card; cost?: number; fullArt?: boolean; availability?: string
}) {
  const meta = <span className="card-meta"><span>{slotNames[card.slot]}{card.element && ' · ' + elementGlyph[card.element] + ' ' + elementInfo[card.element].name}</span><b>{cost}</b></span>
  const art = <Visual id={card.assetId} kind={'card-art' + (card.slot === 'skill3' ? ' ultimate-art' : '')}
    glyph={card.element ? slotNames[card.slot] : '저주'} />
  const copy = <>
    <strong>{card.name}</strong>
    {card.ownerId && <span className="muted">{roster[card.ownerId].name}{availability && ' · ' + availability}</span>}
    <span className="card-copy">{card.description}</span>
  </>
  if (fullArt) return <div className="card-full-face" data-ultimate={card.slot === 'skill3'}>
    {art}
    {meta}
    <div className="card-full-copy">{copy}</div>
  </div>
  return <>{meta}{art}{copy}</>
}
export function UnitFace({ unit }: { unit: Unit }) {
  return <>
    <Visual id={unit.portraitAssetId} kind="unit-art" />
    <strong>{unit.name}</strong>
    <span className="unit-stat">{elementInfo[unit.element].name}</span>
    <meter min={0} max={unit.maxHp} value={unit.currentHp} aria-label={unit.name + ' 체력'} />
    <span className="unit-stat">HP {unit.currentHp}/{unit.maxHp} · 보호막 {unit.shield}</span>
    <span className="status">{Object.entries(unit.statusEffects).map(([key, value]) => statusNames[key as Status] + ' ' + value).join(' · ') || (unit.isAlive ? '' : '쓰러짐')}</span>
  </>
}
