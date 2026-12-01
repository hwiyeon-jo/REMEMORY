import { expect, it } from 'vitest'
import { rosterIds } from './roster'
import { skillVisual } from './skillVisuals'
import manifests from './vfx-manifests.json'

it('16명 모두의 각 스킬에 독립적인 시각 효과를 등록한다', () => {
  const skills = rosterIds.flatMap(owner => [1, 2, 3].map(slot => skillVisual(owner + '_skill' + slot)))
  expect(skills).toHaveLength(48)
  expect(skills.every(Boolean)).toBe(true)
  expect(new Set(skills.map(cue => JSON.stringify(cue))).size).toBe(48)
  expect(skills.filter(cue => cue?.ultimate)).toHaveLength(16)
  expect(skillVisual('ian_attack')).toBeUndefined()
})

it('등록된 VFX 아틀라스는 스킬별 프레임 수, FPS, 순서와 범위를 지킨다', () => {
  expect(Object.keys(manifests)).toHaveLength(48)
  for (const [id, manifest] of Object.entries(manifests)) {
    const ultimate = id.endsWith('_skill3')
    expect(manifest.frameCount).toBe(ultimate ? 12 : 10)
    expect(manifest.fps).toBe(ultimate ? 16 : 15)
    expect(manifest.loop).toBe(false)
    expect(manifest.frames).toHaveLength(manifest.frameCount)
    const columns = manifest.sheetWidth / manifest.frameWidth
    manifest.frames.forEach(({ x, y }, index) => {
      expect(x).toBe(index % columns * manifest.frameWidth)
      expect(y).toBe(Math.floor(index / columns) * manifest.frameHeight)
      expect(y + manifest.frameHeight).toBeLessThanOrEqual(manifest.sheetHeight)
    })
  }
})
