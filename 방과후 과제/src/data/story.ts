import { roster } from './roster'
import type { RosterId, StoryHero } from './roster'

export const chapterFlags = ['clearedPrologue', 'clearedChapterOne', 'clearedChapterTwo', 'clearedChapterThree', 'clearedChapterFour', 'clearedChapterFive'] as const
export const storyFlags = [...chapterFlags, 'trustedSera', 'keptRecord', 'heardNames', 'metLea', 'recruitedKain', 'metAdel', 'recruitedLucia',
  'metNoah', 'metElise', 'metEdwin', 'metGaren', 'metMoira', 'metVera', 'metMia', 'metRivea', 'metSion', 'metErika',
  'keptNegative', 'savedVoice', 'publicTrial', 'keptCopy'] as const
export type Flag = typeof storyFlags[number]
export type Chapter = 0 | 1 | 2 | 3 | 4 | 5
interface Scene {
  chapter: Chapter
  act?: 1 | 2 | 3 | 4 | 5
  background: 'ward' | 'street' | 'court' | 'bell' | 'press' | 'vault' | 'stage' | 'dawn'
  portrait?: string
}
type Entry = { next: string }
export type Node = Scene & (
  | ({ type: 'dialogue'; speaker: string; text: string; alternate?: { flag: Flag; text: string } } & Entry)
  | ({ type: 'narration'; text: string } & Entry)
  | { type: 'choice'; text: string; options: { label: string; next: string; flag: Flag; value: boolean; oblivion?: number }[] }
  | ({ type: 'battle'; title: string; enemies: string[]; guests?: StoryHero[]; finale?: boolean } & Entry)
  | ({ type: 'reward'; cards: string[] } & Entry)
  | ({ type: 'flag'; flag: Flag } & Entry)
  | { type: 'ending'; text: string; alternate?: { flag: Flag; text: string } }
)

const ward = { chapter: 0, background: 'ward' } as const
const street = { chapter: 1, act: 1, background: 'street' } as const
const investigation = { ...street, act: 2 } as const
const court = { chapter: 1, act: 3, background: 'court' } as const
const archive = { ...court, act: 4 } as const
const bell = { chapter: 1, act: 5, background: 'bell' } as const
export const firstNode = 'wake'
export const chapterStarts = [firstNode, 'leaMeet', 'pressMeet', 'vaultArchivist', 'stageEditor', 'dawnThreshold'] as const
export const chapterBosses: Record<Chapter, string> = {
  0: 'tutorial', 1: 'motherFight', 2: 'pressBoss', 3: 'vaultBoss', 4: 'stageBoss', 5: 'dawnBoss',
}
export const chapters = ['눈을 뜨지 말았어야 했다', '이름 없는 거리', '존재하지 않는 역사', '열세 번째 기억', '모든 거짓말의 끝', '종이 멈춘 새벽']
const press = { chapter: 2, background: 'press' } as const
const vault = { chapter: 3, background: 'vault' } as const
const stage = { chapter: 4, background: 'stage' } as const
const dawn = { chapter: 5, background: 'dawn' } as const

function storyStage(id: string, scene: Scene, speaker: RosterId, title: string, enemies: string[],
  before: string, after: string, cards: string[], next: string): Record<string, Node> {
  const portrait = roster[speaker].portraitAssetId
  return {
    [id]: { ...scene, type: 'dialogue', speaker: roster[speaker].name, portrait, text: before, next: id + 'Fight' },
    [id + 'Fight']: { ...scene, type: 'battle', title, enemies, next: id + 'Reward' },
    [id + 'Reward']: { ...scene, type: 'reward', cards, next: id + 'After' },
    [id + 'After']: { ...scene, type: 'narration', text: after, next },
  }
}

export const story: Record<string, Node> = {
  ...storyStage('patrol', investigation, 'kain', '끊긴 순찰선', ['watchdog', 'lanternWraith'],
    '어제 여기서 한 경비가 실종 신고를 받았어. 집에는 식탁이 다섯 자리였는데 신고한 남자는 네 식구라고 우겼지. 아이 하나는 의자를 매일 닦고 있고. 신고서 원본이 저 초소에 있다. 경비가 우리를 알아보지 못하더라도 먼저 말을 걸어 볼 거야. 접수 시각은 종이 울리기 전이야. 접수인의 서명도 남아 있어.',
    '경비는 카인이 내민 동료의 휘장을 오래 바라보다가 출입문에서 비켜났다. 초소 장부에는 증언 직후 압수된 물건들이 적혀 있었다. 다섯 번째 의자의 주인은 이름 대신 손바닥만 한 생일 초를 남겼다. 카인은 초를 봉투에 넣고 자기 이름으로 증거를 접수했다.',
    ['ian_defense', 'sera_skill1'], 'join'),
  ...storyStage('archiveLock', archive, 'lucia', '증언을 삼킨 서고', ['resident', 'lanternWraith'],
    '각주가 있는 책을 펼치면 반대편 책장에서 같은 문장이 사라져요. 원래는 증언자의 주소를 보호하기 위한 장치였는데, 이제는 증언자 자체를 지워 버려요. 저 사서가 책을 넘기는 동안 아래층 가족들은 서로의 얼굴을 못 알아볼 거예요. 저 아래층에는 아직 불을 켜 둔 집이 있어요. 증언을 꺼내면 곧바로 책을 닫아 주세요. 같은 페이지를 두 번 읽으면 우리 이름까지 넘어갈 수 있어요. 그 신호가 오면 서로의 이름부터 불러요.',
    '루시아는 서고 장치에 사람 이름 대신 선반 번호를 적었다. 장치가 빈 선반만 읽는 사이, 우리는 증언을 한 권씩 갈라 서로 다른 가방에 담았다. 루시아는 종탑에서 사라져도 자기 서명만큼은 그대로 둬 달라고 했다. 나는 가방 안쪽에 그녀의 이름을 적었다.',
    ['kain_defense', 'sera_skill2'], 'joinLucia'),

  ...storyStage('pressDarkroom', { ...press, act: 1 }, 'noah', '이중 노출 암실', ['maskedDeputy'],
    '봉쇄 전 사진의 유리창에는 사람들이 웃고 있는데 지금 사진을 확대하면 전부 셔터 쪽을 보고 있어요. 인화실 문을 열면 저기 있던 그림자가 따라 나와요. 인화액이 마르기 전에 유리판을 빼 주세요. 오늘의 거리까지 원본과 함께 지워지면 안 돼요. 문턱의 흰 선에 발을 맞춰요. 그림자가 우리 발보다 먼저 움직이면 그때는 멈춰요. 카메라는 제가 들고 있을게요.',
    '현상액이 잦아들자 서로 다른 두 날짜 아래에서 같은 일련번호가 드러났다. 노아는 자기 사진 뒷면에 빛이 들어온 방향과 우리가 선 위치를 적었다. 누군가가 이 사진을 다시 찍어도, 어디가 원래 카메라 자리였는지는 알아볼 수 있게 하려는 것이었다.',
    ['ian_attack', 'lucia_defense'], 'pressGuard'),
  ...storyStage('pressWard', { ...press, act: 3 }, 'elise', '이름을 되찾는 진료실', ['eater', 'archiveSentinel'],
    '먼저 들어간 분이 자기 아이 이름만 기억해요. 그 이름을 부르면 옆 침대 환자도 눈을 떠요. 반대로 문 밖에서 감시병이 번호를 읽으면 다들 다시 잠들고요. 에드윈 선생님이 번호표를 걷는 동안 복도를 비워 주세요. 잠든 환자에게 대답을 재촉하지 말아요. 깨어나면 먼저 물을 찾을 거예요. 컵은 제가 채워 둘게요.',
    '감시병이 쓰러지자 간격 없이 이어지던 호출이 멎었다. 에드윈은 번호표 뒷면을 돌려주고 환자들이 원하는 이름을 직접 쓰게 했다. 엘리제는 서툰 글씨를 활자로 본떠, 종이 한 장에 여러 사람이 서로를 부를 수 있도록 했다.',
    ['sera_skill1', 'ian_skill2'], 'pressEditor'),
  ...storyStage('pressTypes', { ...press, act: 4 }, 'moira', '금지 활자 보관고', ['archiveSentinel', 'maskedDeputy'],
    '내가 숨긴 활자는 창고 맨 뒤에 있어. “여기 살았다”는 문장을 찍으려면 주민들의 말을 직접 받아 적어야 해. 국장실은 이미 “여기는 빈 도시였다”는 문장을 판형에 고정해 뒀지. 그 줄만은 인쇄기까지 보내면 안 돼. 내 집 주소도 그중 하나야. 판을 들어 보면 빠진 자리에 내가 긁은 흠이 있어. 그 흠이 보이는 쪽이 원본이야.',
    '모이라는 판형에서 빈 도시라는 활자만 빼냈다. 대신 자기 집 주소와 키가 맞지 않아 늘 반쯤 열려 있던 대문 이야기를 새겼다. 다른 식자공들도 서랍에 감춰 둔 옛 주소를 꺼냈다. 첫 신문을 제대로 찍으려면 새벽판 인쇄실을 확보해야 했다.',
    ['kain_skill1', 'lucia_skill2'], 'pressBoss'),

  ...storyStage('vaultEntry', { ...vault, act: 1 }, 'vera', '필체 보관실', ['echoReplica', 'extractor'],
    '원본 필체에 반응하는 문이에요. 당신이 서명하면 통과할 수 있으니 관리국은 그걸 동의라고 부르겠죠. 종이에 손대지 말고 잠금 장치부터 끄세요. 내가 필사한 열두 장은 그제야 증거가 될 수 있어요. 비워 둔 서명 칸도 증거예요. 펜은 거기 내려놓으세요. 문이 열리면 제가 먼저 종이를 확인할게요.',
    '전자 장부가 요구하던 서명란이 검게 꺼졌다. 베라는 종이 위에 얹어 둔 추를 치우고, 열두 번 필사하며 손이 떨려 번진 대목까지 그대로 펼쳤다. 사본의 흠집 덕에 원본과 같은 사람의 자필이라는 관리국 설명이 틀렸음을 보일 수 있었다.',
    ['ian_defense', 'sera_skill3'], 'vaultNurse'),
  ...storyStage('vaultSeal', { ...vault, act: 3 }, 'rivea', '가짜 동의의 인장', ['extractor', 'clockWarden'],
    '이 벽에 붙은 서명은 한 장씩 읽어야 해요. 오른쪽 묶음은 주민들의 것이고, 왼쪽은 같은 사람의 글씨가 열두 번 반복돼요. 처리관이 전부 태우기 전에 묶음을 나눠 주세요. 그래야 어떤 종이에 누가 동의했는지 말할 수 있어요. 같은 먹을 썼지만 마른 자국은 달라요. 주민 명부가 먼저 작성됐을 가능성이 큽니다. 서명 밑의 풀자국도 그대로 남겨 주세요.',
    '두 서류철을 떼어 내자 벽에 남은 풀자국이 달랐다. 원본 이안의 서명은 주민 명부가 만들어지고 한참 뒤에 붙여진 것이었다. 리베아는 떼어 낸 서명을 빈 카드 곁에 눕혔다. 그 카드에서는 우리가 방까지 오는 내내 들리던 숨소리가 났다.',
    ['kain_skill2', 'lucia_defense'], 'vaultChoice'),
  ...storyStage('vaultCopies', { ...vault, act: 4 }, 'sion', '복제 기록의 복도', ['echoReplica', 'clockWarden'],
    '복제본을 하나 지우면 복도 끝에서 다른 복제본이 그 자리에 서. 번호를 지우지 말고 기록이 움직이는 시간을 끊어야 해. 시계가 멈출 때 그 애들한테 물어 보자. 같은 이름으로 불리는 게 정말 좋은지. 너도 처음 일어난 곳에서 번호부터 들었잖아. 저 안의 누군가도 그 소리를 기다리고 있어. 시계가 멎으면 먼저 자기 입으로 말할 시간을 줘.',
    '복도는 열세 번째 이름을 출력하려다 멈췄다. 한 복제본은 우리가 자리를 정하려고 하자 자기가 먼저 걷겠다고 했다. 시온은 복제본이 떠난 자리에 확인 도장 대신 빈 의자를 놓았다. 그 뒤 문에는 아직도 원본을 판정하겠다는 문장이 반짝였다.',
    ['ian_skill1', 'lucia_skill1'], 'vaultBoss'),

  ...storyStage('stageBroadcast', { ...stage, act: 1 }, 'erika', '광장 방송탑', ['choir', 'bailiff'],
    '광장 스피커가 관리국 송신실에만 연결돼 있어. 지금이라도 선을 바꾸면 우리 목소리가 광장 끝에 닿아. 어제 방송에서 네메시스 주민의 수를 읽었는데 숫자 뒤에 붙은 “없음”만 열 번 넘게 반복되더라. 송신실 문 바깥에 여분의 선을 뒀어. 불이 켜지면 내가 먼저 말을 걸게. 광장에서 대답이 오면 그때 증인들을 불러. 내가 수신기 옆에서 대답을 기다릴게.',
    '에리카가 마지막 안내 방송을 중간에서 끊었다. 시험 삼아 바람이 센가요, 하고 묻자 광장 끝에서 창문이 덜컹거린다는 대답이 돌아왔다. 카인은 그제야 증인을 모으자는 말을 공문 없이 큰 소리로 할 수 있었다.',
    ['lucia_skill1', 'sera_defense'], 'stageKain'),
  ...storyStage('stageWitness', { ...stage, act: 3 }, 'adel', '증인석의 이중 판결', ['choir', 'chainBeast'],
    '제 이름으로 이미 무죄 판결이 접수됐습니다. 증언을 받기 전에 판결문부터 만들어 둔 거예요. 배심석 뒤 장치가 같은 목소리로 계속 표결합니다. 그것만 조용해지면 주민들 말을 한 사람씩 받을 수 있어요. 첫 증인은 계단 밑에서 기다리고 있어요. 이름을 부르기 전에 발언 순서를 확인할게요. 어떤 진술도 미리 제 결론에 끼워 맞추지 않겠습니다.',
    '장치 안에서는 열두 번의 무죄 선언이 같은 호흡으로 이어졌다. 아델은 판결문을 찢는 대신 작성 시각을 뒷면에 적고 증거 봉투에 넣었다. 증인들이 떠난 뒤에도 봉투의 기록만으로 누가 먼저 말했고 누가 찬성했는지 확인할 수 있었다.',
    ['kain_attack', 'ian_defense'], 'stageLucia'),
  ...storyStage('stageAuthority', { ...stage, act: 4 }, 'lucia', '위임문 보안실', ['bailiff', 'chainBeast'],
    '위임 문장은 손으로 지워도 복구돼요. 저 방의 기록관이 틀린 문장을 원래대로 돌리는 한 그렇죠. 제 각주가 어디에서 복구되는지 보이게 해 둘게요. 복구 요청을 받는 문이 열리면 그 안으로 들어가요. 저 문틈에서 같은 문구가 계속 새어 나오죠. 복구 장치가 그걸 원본으로 인식해요. 통로가 열리면 장치 옆의 기록지를 먼저 챙겨요.',
    '같은 문장이 세 번 반짝인 뒤 빈칸에 그대로 남았다. 루시아는 지워진 위임문 옆에 우리가 왜 지웠는지 적었다. 잔뜩 어지러웠던 인계 기록은 한 줄로 정리됐다. 위임의 마지막 사본은 대행자가 들고 있는 문서뿐이었다.',
    ['lucia_skill2', 'sera_skill2'], 'stageBoss'),

  ...storyStage('dawnLanterns', { ...dawn, act: 1 }, 'lea', '꺼지지 않는 등불', ['pulseShadow', 'lanternWraith'],
    '시곗바늘이 움직일 때마다 아래의 등불이 하나씩 꺼져요. 어둠 속에서도 불을 켠 집은 찾을 수 있어요. 저 수문장이 귀를 막지 못하게 해 주세요. 불을 켜 둔 집에서 이름을 읽어 주면 제가 따라 부를게요. 가장 낮은 창문에 작은 등잔이 하나 있어요. 거기서 먼저 이름을 부르기로 했어요. 다른 집에서는 자기 차례까지 불을 켜 둘 거예요.',
    '종탑의 문마다 달린 번호는 그대로였지만 아래에서 부르는 이름이 하나씩 늘었다. 레아는 이름 다음에 들린 대답도 기록했다. 응답이 없는 집은 열린 칸으로 남겨 두었다. 빈칸의 주인이 돌아오면 자기 이름을 직접 적을 수 있었다.',
    ['ian_attack', 'sera_defense'], 'dawnChoice'),
  ...storyStage('dawnSeraGuard', { ...dawn, act: 3 }, 'sera', '되풀이되는 병동', ['patient', 'nurseDoll'],
    '저 병동은 우리가 나가던 날에서 멈춰 있어요. 문을 열 때마다 제가 같은 말을 다시 하죠. 안에서 들리는 말을 전부 막을 필요는 없어요. 그래도 제 손을 놓은 다음에 어디로 갈지는 제가 직접 정할 거예요. 그날은 복도가 끝나지 않을 줄 알았어요. 기억 속의 저는 아직 그 문 앞에 서 있겠죠. 이번에는 먼저 나가도 된다고 말해 주고 싶어요.',
    '안쪽의 세라는 출구로 달리다가 걸음을 늦췄다. 우리 곁의 세라는 잠깐 문을 붙들어 주고 먼저 보내 주었다. 병동이 어긋난 초침과 함께 멀어졌다. 뒤에 남은 것은 병실 번호가 아닌, 열어 둔 문이었다.',
    ['sera_skill3', 'ian_skill2'], 'dawnAbel'),
  ...storyStage('dawnConsent', { ...dawn, act: 4 }, 'kain', '종줄의 마지막 봉인', ['maskedDeputy', 'clockWarden'],
    '어느 쪽을 기록하든 도시가 한 사람의 서류에 매달리게 두면 또 시작이야. 왼쪽 장치에 종줄이 두 겹으로 감겨 있어. 우리가 멈춰야 하는 건 바깥쪽 줄과 시계뿐이다. 내가 주민들의 서류를 가져갈 테니 넌 아벨을 따라가. 종 아래에 사람이 모여 있어. 먼저 창을 열어 줄이 떨어질 자리부터 알려. 깊은 쪽 줄까지 끊으면 우리가 모은 증언도 사라질 수 있어.',
    '풀린 밧줄은 탑 아래로 떨어졌지만 사람들은 피하지 않았다. 몇 사람이 줄을 접어 입구 옆에 놓았다. 아벨이 위층으로 올라가는 소리가 들렸다. 문을 향하는 동안 나는 이번에는 아무 서류에도 서명하지 않았다.',
    ['kain_skill3', 'lucia_defense'], 'dawnBoss'),

  wake: { ...ward, type: 'narration', text: '새벽 3시 33분. 종이 울리자 제7 격리병동의 모든 시계가 멈췄다. 손목 띠에 적힌 이름은 이안. 읽을 수는 있었지만 내 이름이라는 느낌은 들지 않았다.', next: 'sera' },
  sera: { ...ward, type: 'dialogue', speaker: '세라', portrait: 'sera_portrait', text: '카드를 챙겨요, 이안. 당신은 기록자예요. 다른 사람의 기억을 카드에 되살릴 수 있죠. 설명은 문 밖에서 할게요. 주머니 안쪽에 카드가 두 장 있어요. 하나는 제가 숨겼고 다른 하나는 당신이 쥔 채로 깨어났어요. 문 쪽 발소리가 멎으면 제 뒤로 와요.', next: 'trust' },
  trust: { ...ward, type: 'choice', portrait: 'sera_portrait', text: '세라가 손을 내민다. 그녀의 손목에는 내 것과 똑같은 자국이 있다.', options: [
    { label: '세라의 손을 잡는다', flag: 'trustedSera', value: true, next: 'exit' },
    { label: '먼저 출구부터 확인한다', flag: 'trustedSera', value: false, oblivion: 10, next: 'exit' },
  ] },
  exit: { ...ward, type: 'dialogue', speaker: '세라', portrait: 'sera_portrait', text: '좋아요. 제가 뒤에 있을게요. 문 너머에서 우릴 따라 하는 목소리가 나도 돌아보지 마요. 문고리가 먼저 도는 쪽을 보세요. 손잡이가 멈추면 제가 신호할게요. 복도에 나가면 왼쪽 벽을 따라가요. 우리가 돌아갈 병실은 이제 여기 없어요.', alternate: { flag: 'trustedSera', text: '고마워요. 이번에는 같이 나가요. 문 너머에서 제 목소리가 나도, 지금 잡은 손을 놓지 마요. 제 손이 떨려도 신호는 한 번만 할 거예요. 손잡이는 제가 열게요. 복도에선 저보다 벽에 붙어 걸어요. 제 목소리가 둘로 나뉘면 지금 잡은 손을 믿어요.' }, next: 'tutorial' },
  tutorial: { ...ward, type: 'battle', title: '제7 격리병동', enemies: ['mercy'], guests: ['sera'], next: 'wardReward' },
  wardReward: { ...ward, type: 'reward', cards: ['ian_attack', 'ian_defense', 'ian_skill2'], next: 'death' },
  death: { ...ward, type: 'narration', text: '출구의 사망 대장 맨 위에 내 이름이 있었다. 사망 확인 시각 03:33. 그 아래 열두 줄은 종이가 헤질 만큼 지워져 있었다.', next: 'record' },
  record: { ...ward, type: 'choice', portrait: 'sera_portrait', text: '세라가 사망 대장에서 눈을 떼지 못한다.', options: [
    { label: '대장의 한 장을 찢어 챙긴다', flag: 'keptRecord', value: true, next: 'prologueClear' },
    { label: '대장을 덮고 병동을 떠난다', flag: 'keptRecord', value: false, oblivion: -6, next: 'prologueClear' },
  ] },
  prologueClear: { ...ward, type: 'flag', flag: 'clearedPrologue', next: 'leaMeet' },
  leaMeet: { ...street, type: 'flag', flag: 'metLea', next: 'lea' },
  lea: { ...street, type: 'dialogue', speaker: '레아', portrait: 'lea_portrait', text: '이안, 저 간판에는 어제까지만 해도 주인의 이름이 적혀 있었어요. 글자는 지워졌는데 명찰에서 나는 잔향은 남아 있어요. 따라가 볼래요? 종이 울리고 나서 다들 저 가게를 빈집이라고 불러요. 그런데 맞은편 제빵사는 매일 빵을 하나 더 구워요. 놓고 가는 자리가 늘 같아요. 그 사람이 못 떠올리는 이름부터 찾아봐요.', next: 'market' },
  kain: { ...investigation, type: 'dialogue', speaker: '카인', portrait: 'kain_portrait', text: '기록관리국 조사관 카인이다. 구시가지 사람들이 자기 이름을 잊고 있어. 종이 울리고 한 사람의 존재가 사라지는 현상, 우리는 결락이라고 부른다. 나는 어제 보고서를 올렸어. 오늘 돌아온 사본에는 신고자 이름이 비었더군. 난 그 사람을 직접 만났고 얼굴도 기억해. 네가 가진 기록과 내 신고서를 대조해 보자.', alternate: { flag: 'keptRecord', text: '그 대장, 국장 인장이 찍혀 있군. 이걸 보관해 둬. 구시가지의 결락과 관계가 있을지도 모른다. 그 인장은 일반 신고서에 쓰지 않아. 나도 같은 인장을 받은 사본을 본 적이 있다. 두 기록이 연결된다면 봉쇄 명령이 내려온 시각을 확인할 수 있어. 이걸 초소까지는 내 이름으로 가져가자.' }, next: 'kainCase' },
  kainCase: { ...investigation, type: 'narration', text: '카인과 함께 역순으로 순찰 기록을 대조했다. 이름이 사라진 사람들은 전날 모두 기록재판소에서 증언했다. 카인은 조사관 인장을 떼어 내 손에 쥐여 주었다. “혼자 들어가면 네 이름부터 지울 거야. 같이 가자.”', next: 'patrol' },
  join: { ...investigation, type: 'flag', flag: 'recruitedKain', next: 'clue' },
  market: { ...street, type: 'narration', text: '시장 간판에는 상호만 남고 주인의 이름이 지워져 있다. 한 주민이 빈 얼굴을 돌렸다. 그 옆에는 병동에서 듣던 흐느낌이 배수구를 타고 올라온다.', next: 'streetFight' },
  streetFight: { ...street, type: 'battle', title: '빈 간판의 거리', enemies: ['resident', 'watchdog'], next: 'streetReward' },
  streetReward: { ...street, type: 'reward', cards: ['sera_skill1', 'sera_defense', 'ian_skill1'], next: 'kain' },
  clue: { ...court, type: 'choice', text: '우편함 안에서 지워진 이름들이 서로를 부른다. 세라의 목소리가 그 사이에 섞여 있다.', options: [
    { label: '목소리를 끝까지 듣는다', flag: 'heardNames', value: true, oblivion: 14, next: 'adelMeet' },
    { label: '우편함을 닫고 재판소로 향한다', flag: 'heardNames', value: false, next: 'adelMeet' },
  ] },
  adelMeet: { ...court, type: 'flag', flag: 'metAdel', next: 'adel' },
  adel: { ...court, type: 'dialogue', speaker: '아델', portrait: 'adel_portrait', text: '피고인 이안. 이 공소장에 당신의 이름은 하나지만 증언은 열두 개예요. 배심석 밑에서 기록을 삼키는 것이 나왔습니다. 먼저 그 녀석이 삼킨 증언을 돌려받죠. 누구도 증언을 확인하기 전에는 신문을 시작하지 않겠습니다. 저 기록이 사라지면 남는 건 공소장뿐이에요. 여기 있는 분들이 자기 이야기를 직접 들려줄 수 있게 해 주세요.', next: 'eaterFight' },
  eaterFight: { ...court, type: 'battle', title: '기록재판소', enemies: ['resident'], next: 'eaterReward' },
  eaterReward: { ...court, type: 'reward', cards: ['kain_attack', 'kain_skill1', 'sera_skill2', 'ian_defense'], next: 'lucia' },
  lucia: { ...archive, type: 'dialogue', speaker: '루시아', portrait: 'lucia_portrait', text: '원본은 지워졌어요. 하지만 증언을 옮겨 쓴 각주는 살아 있어요. 이안, 다른 판결문에도 같은 서명이 있습니다. 종탑에 원본이 남았는지 같이 확인해요. 같은 서명이 여러 번 나오는 건 우연이 아니에요. 지워진 페이지마다 각주 번호가 한 칸씩 밀려 있어요. 번호를 따라가면 우리가 잃은 증언의 순서를 되짚을 수 있어요.', next: 'archiveProof' },
  archiveProof: { ...archive, type: 'narration', text: '루시아가 각주를 원래 순서로 되돌리자 종탑으로 향하는 길과 네 사람의 이름이 나타났다. 첫 줄에는 내 이름이 적혀 있었다.', next: 'archiveLock' },
  joinLucia: { ...archive, type: 'flag', flag: 'recruitedLucia', next: 'motherVoice' },
  motherVoice: { ...bell, type: 'dialogue', speaker: '어머니', portrait: 'enemy_mother', text: '또 왔구나, 이안. 이번에는 네가 누구의 이름을 빌렸는지 알고 왔니? 네가 누웠던 침대가 아직 비어 있단다. 네가 기억 못 하는 아이들도 거기서 잠이 들었지. 그중 아무도 자기 이름을 골라 본 적은 없어. 오늘은 네가 문을 열었구나. 이제는 내가 듣고 있을 테니 네 이름을 말해 보렴.', alternate: { flag: 'heardNames', text: '내가 불러 준 이름을 모두 들었구나. 그런데 왜 네 이름만 내 목소리에서 찾는 거니, 이안? 네가 누웠던 침대가 아직 비어 있단다. 네가 기억 못 하는 아이들도 거기서 잠이 들었지. 그중 아무도 자기 이름을 골라 본 적은 없어. 오늘은 네가 문을 열었구나. 이제는 내가 듣고 있을 테니 네 이름을 말해 보렴.' }, next: 'motherFight' },
  motherFight: { ...bell, type: 'battle', title: '3시 33분의 종탑', enemies: ['screamCollector'], finale: true, next: 'motherReward' },
  motherReward: { ...bell, type: 'reward', cards: ['lucia_attack', 'lucia_skill1', 'kain_skill2'], next: 'repeat' },
  repeat: { ...bell, type: 'narration', text: '종 안쪽에 같은 전투 기록이 열두 번 새겨져 있었다. 처치자 이안. 기록 승인자 초대 국장 아벨. 열세 번째 줄 위로 방금 흘린 피가 번졌다.', next: 'clear' },
  clear: { ...bell, type: 'flag', flag: 'clearedChapterOne', next: 'preview' },
  preview: { ...bell, type: 'narration', text: '다음 날의 신문에는 네메시스가 폐쇄된 적 없다고 적혀 있었다. 발행 날짜는 내가 태어나기 17년 전이었다. 인쇄소 주소는 오늘 아침에도 사람을 받는 곳이었다.', next: 'pressMeet' },

  pressMeet: { ...press, act: 1, type: 'flag', flag: 'metNoah', next: 'pressNoah' },
  pressNoah: { ...press, act: 1, type: 'dialogue', speaker: '노아', portrait: 'noah_portrait', text: '같은 거리의 사진 두 장이에요. 첫 장은 봉쇄 전, 둘째 장은 오늘. 그런데 셔터를 누른 건 한 번뿐이었어요. 두 장에 같이 찍힌 사람은 당신뿐이에요. 오늘 날짜는 방금 제가 적었어요. 처음에 있던 날짜는 이미 필름 속에 찍혀 있었죠. 어느 쪽이 먼저인지 알려면 암실의 판을 직접 봐야 해요.', next: 'pressChoice' },
  pressChoice: { ...press, act: 1, type: 'choice', portrait: 'noah_portrait', text: '원본 필름을 손에 대니 사진 속의 문들이 일제히 열렸다. 사라진 사람들의 목소리가 필름에 배어 있다.', options: [
    { label: '원본 필름을 보관한다', flag: 'keptNegative', value: true, oblivion: 4, next: 'pressDarkroom' },
    { label: '인화본을 챙기고 필름을 돌려준다', flag: 'keptNegative', value: false, next: 'pressDarkroom' },
  ] },
  pressGuard: { ...press, act: 2, type: 'flag', flag: 'metGaren', next: 'pressGaren' },
  pressGaren: { ...press, act: 2, type: 'dialogue', speaker: '가렌', portrait: 'garen_portrait', text: '봉쇄 영장에 내가 서명했소. 그런데 오늘 본 영장에는 봉쇄 대상이 도시가 아니라 증인들이더군. 인쇄기를 지키는 집행병을 막아 주시오. 종이는 내가 빼내리다. 그때 나는 도장을 찍는 일이 사람을 지키는 일이라고 믿었소. 명단에서 사라진 사람 중 하나는 내 당직 교대자였지. 이번에는 누가 증언할 수 있는지 내 손으로 정하지 않겠소.', next: 'pressFight' },
  pressFight: { ...press, act: 2, type: 'battle', title: '판형을 지키는 집행병', enemies: ['archiveSentinel', 'eater'], next: 'pressReward' },
  pressReward: { ...press, act: 2, type: 'reward', cards: ['kain_skill1', 'ian_defense'], next: 'pressDoctor' },
  pressDoctor: { ...press, act: 3, type: 'flag', flag: 'metEdwin', next: 'pressEdwin' },
  pressEdwin: { ...press, act: 3, type: 'dialogue', speaker: '에드윈', portrait: 'edwin_portrait', text: '명부에서 지워진 사람들은 죽은 게 아닙니다. 적어도 몇은 제 진료실까지 걸어왔어요. 서로 불러 줄 이름이 있으면 몸이 이쪽에 남습니다. 저는 차트의 빈칸을 번호로 메우지 않았어요. 환자가 불러 달라는 이름을 직접 적게 했습니다. 어떤 분은 자기 이름을 듣고 나서야 제 손에 닿는다고 했어요. 그러니 명단을 찾거든 잠든 사람부터 불러 주세요.', next: 'pressSinger' },
  pressSinger: { ...press, act: 3, type: 'flag', flag: 'metElise', next: 'pressElise' },
  pressElise: { ...press, act: 3, type: 'dialogue', speaker: '엘리제', portrait: 'elise_portrait', text: '병동에서 불러 주던 노래의 마지막 마디를 찾았어요. 합창단 명단을 인쇄하면 서로의 목소리를 기억할 수 있어요. 활자판을 바꿔 주세요. 마지막 마디에서 혼자 부르던 목소리가 둘로 갈라져요. 그때 다른 사람이 이름을 이어받는 거예요. 첫 음이 틀려도 괜찮아요. 서로가 부르는 이름만큼은 그대로 남겨 주세요.', next: 'pressWard' },
  pressEditor: { ...press, act: 4, type: 'flag', flag: 'metMoira', next: 'pressMoira' },
  pressMoira: { ...press, act: 4, type: 'dialogue', speaker: '모이라', portrait: 'moira_portrait', text: '신문은 과거를 보도한 적이 없어. 사람들이 믿을 내일을 어제 날짜로 찍었지. 아벨은 다음 호에서 네메시스에 아무도 산 적 없다고 발표할 거야. 처음에는 날짜만 하루 앞당겼어. 다음에는 출근하지 않은 사람을 사직자로 찍더군. 조판을 고치고도 내 이름까지 바뀌는 줄은 몰랐어. 그래서 다음 판을 내가 직접 빼낼 거야.', alternate: { flag: 'keptNegative', text: '그 필름 가장자리에 식자공 번호가 있어. 내가 찍은 조판이 맞아. 아벨은 다음 호에서 네메시스에 아무도 산 적 없다고 발표할 거야. 처음에는 날짜만 하루 앞당겼어. 다음에는 출근하지 않은 사람을 사직자로 찍더군. 조판을 고치고도 내 이름까지 바뀌는 줄은 몰랐어. 그래서 다음 판을 내가 직접 빼낼 거야.' }, next: 'pressTypes' },
  pressBoss: { ...press, act: 5, type: 'battle', title: '새벽판 인쇄실', enemies: ['abyssKeeper'], next: 'pressBossReward' },
  pressBossReward: { ...press, act: 5, type: 'reward', cards: ['lucia_skill1', 'sera_skill2'], next: 'pressProof' },
  pressProof: { ...press, act: 5, type: 'narration', text: '가렌은 영장을, 엘리제는 합창단 명부를 찍었다. 마지막 시험 인쇄에는 제7 격리병동 아래에 있다는 기억 보관실의 평면도가 나왔다. 가장 깊은 방에 원본 이안의 서명이 있었다.', next: 'pressClear' },
  pressClear: { ...press, act: 5, type: 'flag', flag: 'clearedChapterTwo', next: 'vaultArchivist' },

  vaultArchivist: { ...vault, act: 1, type: 'flag', flag: 'metVera', next: 'vaultVera' },
  vaultVera: { ...vault, act: 1, type: 'dialogue', speaker: '베라', portrait: 'vera_portrait', text: '원본 이안의 글씨를 열두 번 베꼈습니다. 마지막 줄은 매번 달랐어요. 죽어가는 사람의 글씨가 아니라, 다시 깨어날 사람에게 건네는 지시 같았죠. 필사하던 날마다 종이의 모서리를 접어 뒀어요. 어디서 내 손이 떨렸는지도 확인할 수 있어요. 관리국은 그 자국까지 원본이라고 부를 거예요. 그래서 당신이 직접 확인해 줬으면 합니다.', next: 'vaultEntry' },
  vaultNurse: { ...vault, act: 2, type: 'flag', flag: 'metMia', next: 'vaultMia' },
  vaultMia: { ...vault, act: 2, type: 'dialogue', speaker: '미아', portrait: 'mia_portrait', text: '꿈에서 깨어난 분들은 종이학을 하나씩 남겨요. 세라 씨 것도 있어요. 다른 사람이 넣어 둔 기억이라도, 그 뒤에 여기서 한 일은 세라 씨가 한 거예요. 처음 접을 때 종이학 목이 자꾸 찢어졌대요. 그래도 새 종이를 청하지 않고 접힌 자국을 그대로 썼어요. 그 학들이 여기까지 오는 길을 알려 줬어요. 세라 씨가 기억을 믿지 못해도 그걸 접은 손은 자기 손이었죠.', next: 'vaultFight' },
  vaultFight: { ...vault, act: 2, type: 'battle', title: '열두 번째 격리문', enemies: ['echoReplica', 'extractor'], next: 'vaultReward' },
  vaultReward: { ...vault, act: 2, type: 'reward', cards: ['sera_skill1', 'ian_skill2'], next: 'vaultWitness' },
  vaultWitness: { ...vault, act: 3, type: 'flag', flag: 'metRivea', next: 'vaultRivea' },
  vaultRivea: { ...vault, act: 3, type: 'dialogue', speaker: '리베아', portrait: 'rivea_portrait', text: '원본은 자신이 동의한 실험에만 서명했어요. 그 서명을 주민 명부 뒤에 붙인 건 아벨이죠. 서명을 빼내면 빈 카드에 남은 목소리부터 흩어질 거예요. 이 방에는 문서만 있는 게 아니에요. 벽 뒤에서 질문을 기다리는 사람들 숨소리가 들려요. 누군가 다시 물어줄 거라고 믿고 남은 거예요. 그들의 답은 우리가 미리 적지 말아요.', next: 'vaultSeal' },
  vaultChoice: { ...vault, act: 3, type: 'choice', text: '빈 카드에서 나와 똑같은 목소리가 들린다. “네가 나를 기억하면, 내가 부탁한 일까지 네 것이 될까?”', options: [
    { label: '목소리와 서명을 함께 보관한다', flag: 'savedVoice', value: true, oblivion: 6, next: 'vaultRestorer' },
    { label: '서명만 증거로 남긴다', flag: 'savedVoice', value: false, oblivion: -5, next: 'vaultRestorer' },
  ] },
  vaultRestorer: { ...vault, act: 4, type: 'flag', flag: 'metSion', next: 'vaultSion' },
  vaultSion: { ...vault, act: 4, type: 'dialogue', speaker: '시온', portrait: 'sion_portrait', text: '열세 번째 절차에는 원본을 되살리는 단계가 없어. 최종 검토자는 지금 살아 있는 이안이야. 저 문 안에서 너를 대신해 서명하려는 것만 막으면 된다. 서명란에 펜을 올리면 시간이 세 번 되감겨. 과거의 네가 거절한 적이 없도록 고치려는 거지. 그래서 이번에는 네가 펜보다 먼저 문을 지나가야 해. 밖의 시계는 내가 붙들고 있을게.', next: 'vaultCopies' },
  vaultBoss: { ...vault, act: 5, type: 'battle', title: '원본 확인 절차', enemies: ['remains'], next: 'vaultBossReward' },
  vaultBossReward: { ...vault, act: 5, type: 'reward', cards: ['ian_skill1', 'lucia_skill2'], next: 'vaultSera' },
  vaultSera: { ...vault, act: 5, type: 'dialogue', speaker: '세라', portrait: 'sera_portrait', text: '제가 처음 한 말은 당신 기억에서 빌렸을지도 몰라요. 지금 하는 말은 제가 고른 거예요. 이안, 내일도 내 이름을 불러 줘요. 병실을 나올 때는 내일 얘기를 하지 못했죠. 이제 제 몫의 기록은 제 손으로 가져갈래요. 틀리게 적은 부분이 있으면 나중에 제가 고치고 싶어요. 우선 당신하고 이 문을 함께 나가고 싶어요.', alternate: { flag: 'savedVoice', text: '그 목소리를 들고 가는 건 당신 선택이에요. 그 사람이 나를 기억하던 방식까지 따라갈 필요는 없어요. 내일은 지금의 당신이 내 이름을 불러 줘요. 병실을 나올 때는 내일 얘기를 하지 못했죠. 이제 제 몫의 기록은 제 손으로 가져갈래요. 틀리게 적은 부분이 있으면 나중에 제가 고치고 싶어요. 우선 당신하고 이 문을 함께 나가고 싶어요.' }, next: 'vaultClear' },
  vaultClear: { ...vault, act: 5, type: 'flag', flag: 'clearedChapterThree', next: 'stageEditor' },

  stageEditor: { ...stage, act: 1, type: 'flag', flag: 'metErika', next: 'stageErika' },
  stageErika: { ...stage, act: 1, type: 'dialogue', speaker: '에리카', portrait: 'erika_portrait', text: '종이 울리기 직전 한 문장만 바꿀 수 있어. 내 대본은 “아무도 기억하지 않는다”로 끝나. 새 문장을 쓰려면 먼저 사람들이 이 문장이 거짓말임을 들어야 해. 방송실에는 내가 쓴 원고가 한 장 더 있어. 거기엔 아무 말도 적지 않았어. 광장에 온 사람들이 자기 말로 채울 자리야. 누군가 목이 메면 그 침묵도 방송에 남길 거야.', next: 'stageBroadcast' },
  stageKain: { ...stage, act: 2, type: 'dialogue', speaker: '카인', portrait: 'kain_portrait', text: '아벨이 항소를 받겠다고 한다. 대신 증인 전원을 국장실로 데려오라고 했어. 다시 법정 문을 닫게 둘 수는 없다. 어디서 증언할지 네가 정해. 국장실로 가면 그쪽이 출입 기록을 쥐게 돼. 광장에 남으면 증인들끼리 서로의 말을 들을 수 있어. 어느 쪽이든 들어오고 나갈 길은 확보하겠다.', next: 'stageChoice' },
  stageChoice: { ...stage, act: 2, type: 'choice', portrait: 'kain_portrait', text: '광장에 모인 주민들은 이름을 불릴까 봐 겁을 내면서도 서류를 들고 기다린다.', options: [
    { label: '광장에서 공개 증언을 연다', flag: 'publicTrial', value: true, next: 'stageFight' },
    { label: '이름을 가린 진술서를 공개한다', flag: 'publicTrial', value: false, next: 'stageFight' },
  ] },
  stageFight: { ...stage, act: 2, type: 'battle', title: '재판소 앞 봉쇄선', enemies: ['chainBeast', 'bailiff'], next: 'stageReward' },
  stageReward: { ...stage, act: 2, type: 'reward', cards: ['kain_skill2', 'lucia_defense'], next: 'stageAdel' },
  stageAdel: { ...stage, act: 3, type: 'dialogue', speaker: '아델', portrait: 'adel_portrait', text: '이름을 가려도 진술은 유효합니다. 누가 무엇을 잃었는지 확인할 자료가 있어요. 이제 기억을 지울 권한이 있었다는 쪽이 증명해야 합니다. 기록을 바꾼 시각은 확인해 뒀습니다. 아벨 씨가 동의를 근거로 들면 원본 양식도 보여 드릴 수 있어요. 진술 순서는 증인들이 정합니다. 먼저 묻고 나서 기다리는 것부터 다시 시작하죠.', alternate: { flag: 'publicTrial', text: '광장에 있는 분들의 진술을 모두 접수했습니다. 같은 이름으로 덮어쓸 수 없도록 개별 기록으로 남겼어요. 이제 아벨 씨의 차례입니다. 기록을 바꾼 시각은 확인해 뒀습니다. 아벨 씨가 동의를 근거로 들면 원본 양식도 보여 드릴 수 있어요. 진술 순서는 증인들이 정합니다. 먼저 묻고 나서 기다리는 것부터 다시 시작하죠.' }, next: 'stageWitness' },
  stageLucia: { ...stage, act: 4, type: 'dialogue', speaker: '루시아', portrait: 'lucia_portrait', text: '아벨의 권한은 문장 하나예요. “삭제는 당사자의 동의로 갈음한다.” 그 문장이 사라지면 종탑을 열 수 있어요. 위임장을 보관한 장치부터 부숴요. 인쇄기에서 본 것과 같은 문구예요. 이름 칸만 바꾸면 동의한 사람이 매번 달라지죠. 복구 장치를 끄면 마지막 사본의 위치가 남을 거예요.', next: 'stageAuthority' },
  stageBoss: { ...stage, act: 5, type: 'battle', title: '국장 대행과 위임장', enemies: ['apostle'], next: 'stageBossReward' },
  stageBossReward: { ...stage, act: 5, type: 'reward', cards: ['lucia_skill3', 'sera_skill3'], next: 'stageClear' },
  stageClear: { ...stage, act: 5, type: 'flag', flag: 'clearedChapterFour', next: 'dawnThreshold' },

  dawnThreshold: { ...dawn, act: 1, type: 'narration', text: '종탑의 시곗바늘은 세 시 삼십일 분을 가리킨다. 층계마다 옛날 네메시스의 출근길, 장례식, 첫 등교일이 번갈아 나타났다. 도시가 잊을 것과 남길 것을 정하는 곳이었다.', next: 'dawnLea' },
  dawnLea: { ...dawn, act: 1, type: 'dialogue', speaker: '레아', portrait: 'lea_portrait', text: '아래에서는 한 집씩 불을 켜고 있어요. 만나고 싶은 사람을 기억하는 집부터요. 모든 기억을 되돌려 달라는 사람은 없었어요. 첫 집에선 돌아오지 않은 동생 이름을 불렀어요. 둘째 집에선 아무 말 없이 창만 열어 뒀고요. 그 집에선 아직 자기 차례를 정하지 못한 거예요. 우리 쪽에서도 대답을 재촉하지 말아요.', next: 'dawnLanterns' },
  dawnChoice: { ...dawn, act: 2, type: 'choice', text: '아벨이 결정권을 도시로 돌려주려면 열세 번째 기록의 연결을 끊어야 한다. 나는 남겨 둔 기억을 누구에게 맡길지 정한다.', options: [
    { label: '원본을 봉인하고 사본을 보관한다', flag: 'keptCopy', value: true, next: 'dawnFight' },
    { label: '사본까지 당사자들에게 돌려준다', flag: 'keptCopy', value: false, next: 'dawnFight' },
  ] },
  dawnFight: { ...dawn, act: 2, type: 'battle', title: '멈춘 시계의 계단', enemies: ['clockWarden', 'echoReplica'], next: 'dawnReward' },
  dawnReward: { ...dawn, act: 2, type: 'reward', cards: ['ian_defense', 'kain_defense'], next: 'dawnSera' },
  dawnSera: { ...dawn, act: 3, type: 'dialogue', speaker: '세라', portrait: 'sera_portrait', text: '처음에는 당신이 기억을 되찾으면 제가 사라질까 봐 두려웠어요. 이제는 제가 무엇을 기억할지도 저한테 물어봐 줬으면 해요. 병실에 돌아가더라도 같은 순서로 문을 열 필요는 없어요. 저는 이제 당신이 먼저 나가라고 해도 잠깐 멈출 수 있어요. 여기서 보고 들은 기억은 제가 골라 가져갈래요. 내려가는 길에 그중 하나를 들려줄게요. 끝까지 듣고 나서 당신 이야기도 해 줘요.', alternate: { flag: 'trustedSera', text: '병동에서 잡아 준 손 기억나요? 내 기억이 어디서 왔든, 이 손을 내민 건 저예요. 이번에는 둘 다 우리 힘으로 내려가요. 병실에 돌아가더라도 같은 순서로 문을 열 필요는 없어요. 저는 이제 당신이 먼저 나가라고 해도 잠깐 멈출 수 있어요. 여기서 보고 들은 기억은 제가 골라 가져갈래요. 내려가는 길에 그중 하나를 들려줄게요. 끝까지 듣고 나서 당신 이야기도 해 줘요.' }, next: 'dawnSeraGuard' },
  dawnAbel: { ...dawn, act: 4, type: 'dialogue', speaker: '아벨', portrait: 'enemy_abel', text: '처음 한 사람의 기억을 지웠을 때는 그가 부탁했다. 그다음부터 묻지 않은 건 나였다. 이제 멈추면 내가 지운 만큼 사람들이 다시 아파할 거다. 첫날에는 이름을 가린 신청서 한 장뿐이었다. 다음 날 문밖에 같은 부탁을 하러 온 사람들이 줄을 섰지. 그 줄이 사라졌을 때 나는 부탁이 끝났어야 한다는 걸 알았다. 그래도 내 손에는 빈 양식이 너무 많이 남아 있었다.', next: 'dawnReply' },
  dawnReply: { ...dawn, act: 4, type: 'narration', text: '나는 대답했다. “그 아픔을 어떻게 할지는 그 사람들이 정해요.” 루시아가 종에서 위임 문장을 긁어냈다. 시계를 한 바퀴 더 돌리려는 아벨의 손이 종줄을 잡았다.', next: 'dawnConsent' },
  dawnBoss: { ...dawn, act: 5, type: 'battle', title: '초대 국장 아벨', enemies: ['abel'], finale: true, next: 'dawnBossReward' },
  dawnBossReward: { ...dawn, act: 5, type: 'reward', cards: ['ian_skill3', 'kain_skill3'], next: 'dawnLastLine' },
  dawnLastLine: { ...dawn, act: 5, type: 'dialogue', speaker: '에리카', portrait: 'erika_portrait', text: '마지막 문장을 적었어. “누구도 남의 이름으로 기억을 지울 수 없다.” 이제 종은 우리가 고른 문장을 한 번만 읽고 멈출 거야. 광장에서 어느 증인이 먼저 읽어 줬어. 다른 사람들도 문장을 알아듣고 자기 이름은 각자 말했지. 이번에는 종이 멎어도 그 말들이 함께 사라지진 않아. 나도 원고에 내 이름을 다시 적을 거야.', next: 'dawnClear' },
  dawnClear: { ...dawn, act: 5, type: 'flag', flag: 'clearedChapterFive', next: 'ending' },
  ending: { ...dawn, act: 5, type: 'ending', text: '새벽 3시 34분. 처음으로 네메시스의 시계가 그 시간을 지났다. 나는 사본을 돌려받으러 온 사람들의 이름을 확인했다. 줄 맨 뒤에서 세라가 내 이름을 불렀다. 나는 돌아보고, 이번에는 그 이름에 대답했다.', alternate: { flag: 'keptCopy', text: '새벽 3시 34분. 처음으로 네메시스의 시계가 그 시간을 지났다. 나는 동의를 받은 사본만 남긴 보관함을 잠갔다. 열쇠는 한 사람에게 맡기지 않았다. 빵집 앞에서 세라가 이안, 하고 불렀다. 나는 돌아보고, 그 이름에 대답했다.' } },
}
