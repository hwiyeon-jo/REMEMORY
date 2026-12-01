import { expect, it } from 'vitest'
import { assets } from './assets'
import { equippedPortraitAsset, outfitOwners, outfits } from './outfits'
import { rosterIds } from './roster'

it('착용 중인 스킨은 목록용 아이콘을, 의상실은 기존 썸네일을 사용한다', () => {
  expect(outfitOwners).toHaveLength(rosterIds.length)
  for (const id of outfitOwners) {
    expect(equippedPortraitAsset(id + '_thumb', [])).toBe(id + '_thumb')
    const equipped = equippedPortraitAsset(id + '_thumb', [id])
    expect(assets[equipped]).toMatch(/-roster[.]webp$/)
    expect(assets[outfits[id].thumbnailId]).toMatch(/-thumb[.]webp$/)
  }
})
