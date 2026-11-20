import type { Flag } from './story'
import type { Element } from '../game/elements'

type Acquisition = { type: 'start' } | { type: 'story'; flag: Flag } | { type: 'future' }
interface Character {
  id: string
  name: string
  element: Element
  role: string
  attack: number
  defense: number
  maxHp: number
  acquisition: Acquisition
  chapter: number
  portraitAssetId: string
  storyTitle: string
  story: string
  reveal?: Flag
}

function character(id: string, name: string, element: Element, role: string,
  stats: readonly [attack: number, defense: number, maxHp: number], chapter: number,
  acquisition: Acquisition, storyTitle: string, story: string, reveal?: Flag) {
  const [attack, defense, maxHp] = stats
  return { id, name, element, role, attack, defense, maxHp, chapter, acquisition,
    portraitAssetId: id + '_portrait', storyTitle, story, reveal } satisfies Character
}

const future = { type: 'future' } as const
export const roster = {
  ian: character('ian', '이안', 'ECHO', '기억 기록자', [12, 10, 52], 0, { type: 'start' }, '빌려 온 이름', '타인의 기억을 카드에 기록할 수 있지만 자신의 과거만은 되살리지 못한다.'),
  lea: character('lea', '레아', 'ECHO', '잔향 추적', [11, 8, 46], 1, future, '빈 우편함', '지워진 이름이 남긴 잔향을 따라 구시가지 순찰 기록을 모은다.', 'metLea'),
  noah: character('noah', '노아', 'ECHO', '망각도 활용', [15, 7, 43], 2, future, '이중 노출', '존재하지 않는 풍경의 사진을 인화한다.'),
  vera: character('vera', '베라', 'ECHO', '기억 재현 공격', [14, 9, 45], 3, future, '기억의 필사', '같은 기억을 다른 사람의 필체로 베낀다.'),
  sera: character('sera', '세라', 'REVERIE', '회복 · 보호막', [7, 12, 42], 0, { type: 'story', flag: 'clearedPrologue' }, '희미한 온기', '병동에서 기록자가 깨어나기를 기다리고 있었다.'),
  elise: character('elise', '엘리제', 'REVERIE', '정화 · 회복', [8, 11, 46], 2, future, '잠든 성가', '악몽에서 돌아오는 사람들의 이름을 적는다.'),
  edwin: character('edwin', '에드윈', 'REVERIE', '보호막 지원', [9, 15, 55], 2, future, '닫힌 문지기', '기록 보관실의 마지막 방벽을 지킨다.'),
  mia: character('mia', '미아', 'REVERIE', '회복 · 정화', [8, 10, 41], 3, future, '새벽의 처방', '깨어나기를 거부하는 환자들을 돌본다.'),
  kain: character('kain', '카인', 'JUDGMENT', '출혈 · 단일 공격', [16, 8, 48], 1, { type: 'story', flag: 'recruitedKain' }, '지워진 간판', '구시가지 사건을 조사하다 병동의 사망 대장을 찾아낸다.'),
  adel: character('adel', '아델', 'JUDGMENT', '처형 · 방어 관통', [17, 10, 49], 1, future, '재판관의 이의', '기록재판소에서 피해자의 이름이 공소장과 일치하는지 확인한다.', 'metAdel'),
  garen: character('garen', '가렌', 'JUDGMENT', '방어 관통', [16, 12, 53], 2, future, '봉인된 영장', '발부된 적 없는 영장을 집행한다.'),
  rivea: character('rivea', '리베아', 'JUDGMENT', '출혈 · 처형', [18, 7, 44], 3, future, '붉은 서명', '판결문에 남은 서명을 추적한다.'),
  lucia: character('lucia', '루시아', 'DISTORTION', '카드 복제 · 디버프', [10, 9, 44], 1, { type: 'story', flag: 'recruitedLucia' }, '각주 밖의 진술', '누군가 삭제한 문장을 다른 기록의 여백에 옮겨 적는다.'),
  moira: character('moira', '모이라', 'DISTORTION', '행동 조작', [10, 10, 47], 2, future, '어긋난 순서', '기록된 사건의 순서를 뒤집어 빈 시간을 찾는다.'),
  sion: character('sion', '시온', 'DISTORTION', '디버프 · 카드 복제', [12, 8, 45], 3, future, '분실된 원본', '원본을 잃어버린 기록에서 복사본을 복구한다.'),
  erika: character('erika', '에리카', 'DISTORTION', '행동 조작 · 약화', [11, 9, 46], 4, future, '마지막 편집', '종이 울리기 직전의 문장만 고칠 수 있다.'),
}
export type RosterId = keyof typeof roster
export const rosterIds = Object.keys(roster) as RosterId[]
export const storyHeroes = ['ian', 'sera', 'kain', 'lucia'] as const
export type StoryHero = (typeof storyHeroes)[number]

export const recruitment = {
  ian: '기본', sera: '기본', kain: '기본', lucia: '기본',
  lea: '한정', noah: '한정', elise: '한정', mia: '한정',
  adel: '한정', rivea: '한정', sion: '한정', erika: '한정',
  vera: '상시', edwin: '상시', garen: '상시', moira: '상시',
} as const satisfies Record<RosterId, '기본' | '한정' | '상시'>
