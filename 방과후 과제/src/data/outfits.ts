import newOutfitAssets from './newOutfitAssets.json'

const standardOutfits = {
  ian: { name: '회중시계', assetId: 'outfit_ian', thumbnailId: 'outfit_ian_thumb' },
  noah: { name: '여름 의상', assetId: 'outfit_noah', thumbnailId: 'outfit_noah_thumb' },
  lea: { name: '쉬는 날', assetId: 'outfit_lea', thumbnailId: 'outfit_lea_thumb' },
  mia: { name: '창가 자리', assetId: 'outfit_mia', thumbnailId: 'outfit_mia_thumb' },
  sera: { name: '등불과 잠옷', assetId: 'outfit_sera', thumbnailId: 'outfit_sera_thumb' },
} as const

const newOutfitNames = {
  vera: '재의 근위',
  elise: '은월 관측자',
  edwin: '백은의 순회 의사',
  kain: '황동 야간 집행관',
  adel: '새벽의 재판관',
  garen: '잿빛 성벽',
  rivea: '푸른 속죄',
  lucia: '밤의 교정자',
  moira: '봉인 서고의 사서',
  sion: '자정 열차의 차장',
  erika: '은가면의 주연',
} as const

type NewOutfitOwner = keyof typeof newOutfitNames
export type OutfitOwner = keyof typeof standardOutfits | NewOutfitOwner

export const newOutfitOwners = newOutfitAssets as NewOutfitOwner[]
export const outfits: Record<OutfitOwner, { name: string; assetId: string; thumbnailId: string }> = {
  ...standardOutfits,
  ...Object.fromEntries(newOutfitOwners.map(id => [id, {
    name: newOutfitNames[id],
    assetId: 'outfit_' + id,
    thumbnailId: 'outfit_' + id + '_thumb',
  }])),
} as Record<OutfitOwner, { name: string; assetId: string; thumbnailId: string }>
export const outfitOwners = Object.keys(outfits) as OutfitOwner[]

export function equippedPortraitAsset(assetId: string, activeOutfits?: readonly OutfitOwner[]) {
  const portrait = /^([a-z]+)_(display|portrait|thumb)$/.exec(assetId)
  if (!portrait) return assetId
  const owner = activeOutfits?.find(id => id === portrait[1] && outfitOwners.includes(id))
  if (!owner) return assetId
  return portrait[2] === 'thumb' ? 'outfit_' + owner + '_roster' : outfits[owner].assetId
}
