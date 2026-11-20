import type { StoryHero } from './roster'

export type Flag = 'trustedSera' | 'keptRecord' | 'heardNames' | 'clearedPrologue' | 'metLea' | 'recruitedKain' | 'metAdel' | 'recruitedLucia' | 'clearedChapterOne' | 'clearedChapterTwo' | 'clearedChapterThree' | 'clearedChapterFour'
export type Chapter = 0 | 1
interface Scene {
  chapter: Chapter
  act?: 1 | 2 | 3 | 4 | 5
  background: 'ward' | 'street' | 'court' | 'bell'
}
type Entry = { next: string }
export type Node = Scene & (
  | ({ type: 'dialogue'; speaker: string; portrait?: string; text: string; alternate?: { flag: Flag; text: string } } & Entry)
  | ({ type: 'narration'; text: string } & Entry)
  | { type: 'choice'; text: string; options: { label: string; next: string; flag: Flag; value: boolean; oblivion?: number }[] }
  | ({ type: 'battle'; title: string; enemies: string[]; guests?: StoryHero[]; finale?: boolean } & Entry)
  | ({ type: 'reward'; cards: string[] } & Entry)
  | ({ type: 'flag'; flag: Flag } & Entry)
  | { type: 'ending'; text: string }
)

const ward = { chapter: 0, background: 'ward' } as const
const street = { chapter: 1, act: 1, background: 'street' } as const
const investigation = { ...street, act: 2 } as const
const court = { chapter: 1, act: 3, background: 'court' } as const
const archive = { ...court, act: 4 } as const
const bell = { chapter: 1, act: 5, background: 'bell' } as const
export const firstNode = 'wake'
export const chapters = ['눈을 뜨지 말았어야 했다', '이름 없는 거리', '존재하지 않는 역사', '열세 번째 기억', '모든 거짓말의 끝']
export const story: Record<string, Node> = {
  wake: { ...ward, type: 'narration', text: '새벽 3시 33분. 종이 울리자 제7 격리병동의 모든 시계가 멈췄다. 손목 띠에 적힌 이름은 이안. 읽을 수는 있었지만 내 이름이라는 느낌은 들지 않았다.', next: 'sera' },
  sera: { ...ward, type: 'dialogue', speaker: '세라', portrait: 'sera_portrait', text: '카드를 챙겨요, 이안. 당신은 기록자예요. 다른 사람의 기억을 카드에 되살릴 수 있죠. 설명은 문 밖에서 할게요.', next: 'trust' },
  trust: { ...ward, type: 'choice', text: '세라가 손을 내민다. 그녀의 손목에는 내 것과 똑같은 자국이 있다.', options: [
    { label: '세라의 손을 잡는다', flag: 'trustedSera', value: true, next: 'exit' },
    { label: '먼저 출구부터 확인한다', flag: 'trustedSera', value: false, oblivion: 10, next: 'exit' },
  ] },
  exit: { ...ward, type: 'dialogue', speaker: '세라', portrait: 'sera_portrait', text: '좋아요. 제가 뒤에 있을게요. 문 너머에서 우릴 따라 하는 목소리가 나도 돌아보지 마요.', alternate: { flag: 'trustedSera', text: '고마워요. 이번에는 같이 나가요. 문 너머에서 제 목소리가 나도, 지금 잡은 손을 놓지 마요.' }, next: 'tutorial' },
  tutorial: { ...ward, type: 'battle', title: '제7 격리병동', enemies: ['failure'], guests: ['sera'], next: 'wardReward' },
  wardReward: { ...ward, type: 'reward', cards: ['ian_attack', 'ian_defense', 'ian_skill2'], next: 'death' },
  death: { ...ward, type: 'narration', text: '출구의 사망 대장 맨 위에 내 이름이 있었다. 사망 확인 시각 03:33. 그 아래 열두 줄은 종이가 헤질 만큼 지워져 있었다.', next: 'record' },
  record: { ...ward, type: 'choice', text: '세라가 사망 대장에서 눈을 떼지 못한다.', options: [
    { label: '대장의 한 장을 찢어 챙긴다', flag: 'keptRecord', value: true, next: 'prologueClear' },
    { label: '대장을 덮고 병동을 떠난다', flag: 'keptRecord', value: false, oblivion: -6, next: 'prologueClear' },
  ] },
  prologueClear: { ...ward, type: 'flag', flag: 'clearedPrologue', next: 'leaMeet' },
  leaMeet: { ...street, type: 'flag', flag: 'metLea', next: 'lea' },
  lea: { ...street, type: 'dialogue', speaker: '레아', portrait: 'lea_portrait', text: '이안, 저 간판에는 어제까지만 해도 주인의 이름이 적혀 있었어요. 글자는 지워졌는데 명찰에서 나는 잔향은 남아 있어요. 따라가 볼래요?', next: 'market' },
  kain: { ...investigation, type: 'dialogue', speaker: '카인', portrait: 'kain_portrait', text: '기록관리국 조사관 카인이다. 구시가지 사람들이 자기 이름을 잊고 있어. 종이 울리고 한 사람의 존재가 사라지는 현상, 우리는 결락이라고 부른다.', alternate: { flag: 'keptRecord', text: '그 대장, 국장 인장이 찍혀 있군. 이걸 보관해 둬. 구시가지의 결락과 관계가 있을지도 모른다.' }, next: 'kainCase' },
  kainCase: { ...investigation, type: 'narration', text: '카인과 함께 역순으로 순찰 기록을 대조했다. 이름이 사라진 사람들은 전날 모두 기록재판소에서 증언했다. 카인은 조사관 인장을 떼어 내 손에 쥐여 주었다. “혼자 들어가면 네 이름부터 지울 거야. 같이 가자.”', next: 'join' },
  join: { ...investigation, type: 'flag', flag: 'recruitedKain', next: 'clue' },
  market: { ...street, type: 'narration', text: '시장 간판에는 상호만 남고 주인의 이름이 지워져 있다. 한 주민이 빈 얼굴을 돌렸다. 그 옆에는 병동에서 듣던 흐느낌이 배수구를 타고 올라온다.', next: 'streetFight' },
  streetFight: { ...street, type: 'battle', title: '빈 간판의 거리', enemies: ['resident', 'patient'], next: 'streetReward' },
  streetReward: { ...street, type: 'reward', cards: ['sera_skill1', 'sera_defense', 'ian_skill1'], next: 'kain' },
  clue: { ...court, type: 'choice', text: '우편함 안에서 지워진 이름들이 서로를 부른다. 세라의 목소리가 그 사이에 섞여 있다.', options: [
    { label: '목소리를 끝까지 듣는다', flag: 'heardNames', value: true, oblivion: 14, next: 'adelMeet' },
    { label: '우편함을 닫고 재판소로 향한다', flag: 'heardNames', value: false, next: 'adelMeet' },
  ] },
  adelMeet: { ...court, type: 'flag', flag: 'metAdel', next: 'adel' },
  adel: { ...court, type: 'dialogue', speaker: '아델', portrait: 'adel_portrait', text: '피고인 이안. 이 공소장에 당신의 이름은 하나지만 증언은 열두 개예요. 배심석 밑에서 기록을 삼키는 것이 나왔습니다. 먼저 그 녀석이 삼킨 증언을 돌려받죠.', next: 'eaterFight' },
  eaterFight: { ...court, type: 'battle', title: '기록재판소', enemies: ['eater'], next: 'eaterReward' },
  eaterReward: { ...court, type: 'reward', cards: ['kain_attack', 'kain_skill1', 'sera_skill2', 'ian_defense'], next: 'lucia' },
  lucia: { ...archive, type: 'dialogue', speaker: '루시아', portrait: 'lucia_portrait', text: '원본은 지워졌어요. 하지만 증언을 옮겨 쓴 각주는 살아 있어요. 이안, 다른 판결문에도 같은 서명이 있습니다. 종탑에 원본이 남았는지 같이 확인해요.', next: 'archiveProof' },
  archiveProof: { ...archive, type: 'narration', text: '루시아가 각주를 원래 순서로 되돌리자 종탑으로 향하는 길과 네 사람의 이름이 나타났다. 첫 줄에는 내 이름이 적혀 있었다.', next: 'joinLucia' },
  joinLucia: { ...archive, type: 'flag', flag: 'recruitedLucia', next: 'motherVoice' },
  motherVoice: { ...bell, type: 'dialogue', speaker: '어머니', portrait: 'enemy_mother', text: '또 왔구나, 이안. 이번에는 네가 누구의 이름을 빌렸는지 알고 왔니?', alternate: { flag: 'heardNames', text: '내가 불러 준 이름을 모두 들었구나. 그런데 왜 네 이름만 내 목소리에서 찾는 거니, 이안?' }, next: 'motherFight' },
  motherFight: { ...bell, type: 'battle', title: '3시 33분의 종탑', enemies: ['mother'], finale: true, next: 'motherReward' },
  motherReward: { ...bell, type: 'reward', cards: ['lucia_attack', 'lucia_skill1', 'kain_skill2'], next: 'repeat' },
  repeat: { ...bell, type: 'narration', text: '종 안쪽에 같은 전투 기록이 열두 번 새겨져 있었다. 처치자 이안. 기록 승인자 초대 국장 아벨. 열세 번째 줄 위로 방금 흘린 피가 번졌다.', next: 'clear' },
  clear: { ...bell, type: 'flag', flag: 'clearedChapterOne', next: 'preview' },
  preview: { ...bell, type: 'ending', text: '다음 날의 신문에는 네메시스가 폐쇄된 적 없다고 적혀 있었다. 발행 날짜는 내가 태어나기 17년 전이었다.' },
}
