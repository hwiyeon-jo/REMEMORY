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
  noah: character('noah', '노아', 'ECHO', '망각도 활용', [15, 7, 43], 2, future, '이중 노출', '존재하지 않는 풍경의 사진을 인화한다.', 'metNoah'),
  vera: character('vera', '베라', 'ECHO', '기억 재현 공격', [14, 9, 45], 3, future, '기억의 필사', '같은 기억을 다른 사람의 필체로 베낀다.', 'metVera'),
  sera: character('sera', '세라', 'REVERIE', '회복 · 보호막', [7, 12, 42], 0, { type: 'story', flag: 'clearedPrologue' }, '희미한 온기', '병동에서 기록자가 깨어나기를 기다리고 있었다.'),
  elise: character('elise', '엘리제', 'REVERIE', '정화 · 회복', [8, 11, 46], 2, future, '잠든 성가', '악몽에서 돌아오는 사람들의 이름을 적는다.', 'metElise'),
  edwin: character('edwin', '에드윈', 'REVERIE', '보호막 지원', [9, 15, 55], 2, future, '닫힌 문지기', '기록 보관실의 마지막 방벽을 지킨다.', 'metEdwin'),
  mia: character('mia', '미아', 'REVERIE', '회복 · 정화', [8, 10, 41], 3, future, '새벽의 처방', '깨어나기를 거부하는 환자들을 돌본다.', 'metMia'),
  kain: character('kain', '카인', 'JUDGMENT', '출혈 · 단일 공격', [16, 8, 48], 1, { type: 'story', flag: 'recruitedKain' }, '지워진 간판', '구시가지 사건을 조사하다 병동의 사망 대장을 찾아낸다.'),
  adel: character('adel', '아델', 'JUDGMENT', '처형 · 방어 관통', [17, 10, 49], 1, future, '재판관의 이의', '기록재판소에서 피해자의 이름이 공소장과 일치하는지 확인한다.', 'metAdel'),
  garen: character('garen', '가렌', 'JUDGMENT', '방어 관통', [16, 12, 53], 2, future, '봉인된 영장', '발부된 적 없는 영장을 집행한다.', 'metGaren'),
  rivea: character('rivea', '리베아', 'JUDGMENT', '출혈 · 처형', [18, 7, 44], 3, future, '붉은 서명', '판결문에 남은 서명을 추적한다.', 'metRivea'),
  lucia: character('lucia', '루시아', 'DISTORTION', '카드 복제 · 디버프', [10, 9, 44], 1, { type: 'story', flag: 'recruitedLucia' }, '각주 밖의 진술', '누군가 삭제한 문장을 다른 기록의 여백에 옮겨 적는다.'),
  moira: character('moira', '모이라', 'DISTORTION', '행동 조작', [10, 10, 47], 2, future, '어긋난 순서', '기록된 사건의 순서를 뒤집어 빈 시간을 찾는다.', 'metMoira'),
  sion: character('sion', '시온', 'DISTORTION', '디버프 · 카드 복제', [12, 8, 45], 3, future, '분실된 원본', '원본을 잃어버린 기록에서 복사본을 복구한다.', 'metSion'),
  erika: character('erika', '에리카', 'DISTORTION', '행동 조작 · 약화', [11, 9, 46], 4, future, '마지막 편집', '종이 울리기 직전의 문장만 고칠 수 있다.', 'metErika'),
}
export type RosterId = keyof typeof roster
export const rosterIds = Object.keys(roster) as RosterId[]

export const promotionSteps = [
  { level: 10, gold: 500 },
  { level: 20, gold: 1000 },
  { level: 30, gold: 1800 },
  { level: 40, gold: 2800 },
  { level: 50, gold: 4200 },
] as const
export type HeroPromotions = Partial<Record<RosterId, number>>

export const promotionMultiplier = 1.5

export function promotionStats(id: RosterId, rank: number) {
  const hero = roster[id]
  const multiplier = promotionMultiplier ** Math.min(Math.max(rank, 0), promotionSteps.length)
  return {
    level: promotionSteps[rank - 1]?.level ?? 1,
    attack: Math.round(hero.attack * multiplier) - hero.attack,
    defense: Math.round(hero.defense * multiplier) - hero.defense,
    maxHp: Math.round(hero.maxHp * multiplier) - hero.maxHp,
  }
}

export const characterEffects = {
  ian: ['열세 번째 기록', '망각도를 쌓아 깨진 자아를 강화하고, 열세 번째 선택으로 이번 턴의 공격을 다시 발동시킵니다.'],
  lea: ['메아리의 선율', '메아리를 쌓아 공격의 실제 HP 피해 일부를 같은 적에게 한 번 더 줍니다.'],
  noah: ['거울의 반격', '적의 공격을 되받아치고, 반사된 죽음은 남은 반격 중첩을 추가 피해로 바꿉니다.'],
  vera: ['피로 맺은 맹세', '자신의 HP를 소모해 강하게 공격하며, 체력이 절반 이하일 때 잊힌 맹세가 추가 피해를 줍니다.'],
  sera: ['기억의 온기', '아군 전체의 체력을 회복하고 망각도를 낮춰 파티의 전투를 안정시킵니다.'],
  elise: ['영원한 자장가', '일반 적을 재워 다음 행동을 취소하고, 필살기로 보스를 약화시킵니다.'],
  edwin: ['기억 봉합', '아군 전체를 치료하고 해로운 상태 이상을 정화합니다.'],
  mia: ['천 마리의 약속', '아군 공용 보호막을 만들고, 필살기로 아군 각자가 다음에 받는 공격 피해를 줄입니다.'],
  kain: ['붉은 탄흔', '사격으로 출혈을 남기고, 침묵 명령으로 일반 적의 행동을 취소하거나 보스를 약화시킵니다.'],
  adel: ['심판 표식', '표식으로 적이 받는 공격 피해를 늘리고, 최종 선고로 표식을 소모하며 강한 일격을 가합니다.'],
  garen: ['종언 집행', '보호막을 무시하고, 적의 체력이 30% 이하일 때 필살기의 기본 피해가 증가합니다.'],
  rivea: ['고통의 전이', '한 번의 카드 사용으로 아군 전체를 회복시키고 적을 공격하며, 반격을 준비할 수 있습니다.'],
  lucia: ['기록 위조', '적의 강화를 제거하고 손패 카드의 전투 한정 사본을 만듭니다.'],
  moira: ['금서 해방', '적에게 취약을 걸고, 손패 한 장을 버려 세 장을 드로우합니다.'],
  sion: ['지워진 일초', '행동력을 되찾고, 필살기 사용 후 같은 턴의 다음 카드를 비용 없이 사용합니다.'],
  erika: ['환영 연극', '환영으로 자신이 받는 공격 피해를 줄이고, 적에게 약화를 부여합니다.'],
} as const satisfies Record<RosterId, readonly [name: string, description: string]>
export const storyHeroes = ['ian', 'sera', 'kain', 'lucia'] as const
export type StoryHero = (typeof storyHeroes)[number]

export const recruitment = {
  ian: '기본', sera: '기본', kain: '기본', lucia: '기본',
  lea: '한정', noah: '한정', elise: '한정', mia: '한정',
  adel: '한정', rivea: '한정', sion: '한정', erika: '한정',
  vera: '상시', edwin: '상시', garen: '상시', moira: '상시',
} as const satisfies Record<RosterId, '기본' | '한정' | '상시'>
