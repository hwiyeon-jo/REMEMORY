import { useState } from 'react'
import type { CSSProperties } from 'react'
import { roster } from '../data/roster'
import { slotNames } from '../data/cards'
import { assetUrl } from '../data/assets'
import { equippedPortraitAsset } from '../data/outfits'
import { useGame } from '../store'
import type { Card } from '../game/types'
import { elementInfo } from '../game/elements'
import type { ProgressReward } from '../game/progress'

const glyphs: Record<string, string> = {
  ian_portrait: '◈', sera_portrait: '✦', kain_portrait: '✕',
  enemy_failure: '◬', enemy_resident: '◌', enemy_patient: '◔', enemy_eater: '◇', enemy_mother: '♜',
  enemy_chainBeast: '◇', enemy_bailiff: '⚔', enemy_presskeeper: '▤', enemy_echoReplica: '◈', enemy_originalGuard: '⛨',
  enemy_maskedDeputy: '◒', enemy_regent: '♜', enemy_clockWarden: '◴', enemy_abel: '♛',
  공격: '✕', 방어: '◇', 지원: '✦', 전술: '◈', 특수: '✶', 저주: '◬',
}

export function menuFrameStyle(kind: 'panel' | 'party' | 'equipment'): CSSProperties {
  const url = assetUrl('menu_frame_' + kind)
  return url ? { '--menu-frame-image': 'url("' + url + '")' } as CSSProperties : {}
}

export function Visual({ id, kind, glyph, baseArt = false, preferredId }: {
  id: string; kind: string; glyph?: string; baseArt?: boolean; preferredId?: string
}) {
  const assetId = useGame(state => preferredId ?? (baseArt ? id : equippedPortraitAsset(id, state.save.settings.activeOutfits)))
  return <VisualImage key={assetId + ':' + id} id={id} assetId={assetId} kind={kind} glyph={glyph} />
}

function VisualImage({ id, assetId, kind, glyph }: { id: string; assetId: string; kind: string; glyph?: string }) {
  const [failed, setFailed] = useState<string>()
  const skinUrl = assetId === id ? undefined : assetUrl(assetId)
  const url = skinUrl && failed !== skinUrl ? skinUrl : assetUrl(id)
  return <div className={'visual ' + kind} aria-hidden="true">
    {url && url !== failed ? <img key={url} src={url} alt="" onError={() => setFailed(url)} /> : <span>{glyphs[glyph ?? id] ?? '✧'}</span>}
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
export function RewardAmounts({ reward }: { reward: ProgressReward }) {
  return <span className="reward-amounts">
    <span>경험치 {reward.xp.toLocaleString('ko-KR')}</span>
    <span>골드 {reward.gold.toLocaleString('ko-KR')}</span>
    <span>기억 결정 {reward.memory.toLocaleString('ko-KR')}</span>
  </span>
}
