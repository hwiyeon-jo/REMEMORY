import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { recruitment, roster, rosterIds } from '../data/roster'
import type { RosterId } from '../data/roster'
import { signatureWeapons } from '../data/weapons'
import { elementInfo } from '../game/elements'
import { useGame } from '../store'
import { menuFrameStyle, Visual } from './visuals'

function WeaponImage({ owner, owned, detail = false }: { owner: RosterId; owned: boolean; detail?: boolean }) {
  return <div className={detail ? 'weapon-display weapon-display-detail' : 'weapon-display'} data-unowned={!owned}>
    <div className="weapon-frame">
      <Visual id={owner + '_weapon'} kind={detail ? 'weapon-art' : 'weapon-thumb'} glyph="◇" />
      <Visual id={'weapon_frame_' + roster[owner].element} kind="weapon-frame-art" />
    </div>
  </div>
}

function WeaponCategory({ owner }: { owner: RosterId }) {
  const category = recruitment[owner]
  return <span className="recruitment-label" data-recruitment={category}>{category}</span>
}

export function WeaponsScreen() {
  const progress = useGame(state => state.save.progress)
  const [id, select] = useState<RosterId>('ian')
  if (!progress) return <Navigate to="/" replace />
  const weapon = signatureWeapons[id]
  const copies = progress.summons.weapons[id] ?? 0
  const element = elementInfo[roster[id].element].name
  return <section className="weapon-screen signature-weapons">
    <header className="roster-header"><Link to="/home">← 메인</Link><h1>무기 관리</h1></header>
    <div className="weapon-workspace">
      <div className="weapon-list menu-frame-panel" style={menuFrameStyle('panel')} role="group" aria-label="전용 무기 목록">
        {rosterIds.map(owner => {
          const ownerJoined = !!progress.summons.weapons[owner]
          return <button key={owner} className="menu-frame-equipment" style={menuFrameStyle('equipment')} aria-pressed={id === owner} onClick={() => select(owner)}>
          <WeaponImage owner={owner} owned={ownerJoined} />
          <strong>{signatureWeapons[owner].name}</strong>
          <small>{roster[owner].name} <WeaponCategory owner={owner} />{!ownerJoined && ' · 미획득'}</small>
        </button>
        })}
      </div>
      <article className="weapon-preview menu-frame-panel" style={menuFrameStyle('panel')}>
        <WeaponImage owner={id} owned={copies > 0} detail />
        <div className="weapon-details">
          <p className="eyebrow">{roster[id].name} 전용 무기 · {element} <WeaponCategory owner={id} /></p>
          <h2>{weapon.name}</h2>
          <p className="muted">{copies ? '보유 ' + copies + '개' : '미획득'}</p>
          <dl>
            <dt>기본 능력</dt><dd>{weapon.stat} +{weapon.bonus}</dd>
            <dt>추가 효과</dt><dd>{weapon.effect}</dd>
          </dl>
          <p className="muted">덱 편성에서 장착하면 전투에 적용됩니다.</p>
        </div>
        <button className="primary weapon-merge" disabled>중첩하기</button>
      </article>
    </div>
  </section>
}

