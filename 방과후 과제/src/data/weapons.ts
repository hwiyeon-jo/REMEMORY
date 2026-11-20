import type { RosterId } from './roster'

interface SignatureWeapon {
  name: string
  stat: '공격력' | '방어력' | '생명력'
  bonus: number
  effect: string
}

export const signatureWeapons = {
  ian: { name: '열세 번째 기록', stat: '공격력', bonus: 9, effect: '전투 중 망각도가 처음 50 이상이 되면 카드 3장을 뽑고 공격 준비 +8을 얻는다.' },
  lea: { name: '붉은 애도의 현', stat: '공격력', bonus: 7, effect: '매 턴 처음 발동하는 메아리의 추가 피해가 6 증가한다.' },
  noah: { name: '금이 간 반사경', stat: '방어력', bonus: 9, effect: '매 적 턴 첫 반격의 피해가 5 증가하고 자신에게 보호막 10을 부여한다.' },
  vera: { name: '부러진 맹세', stat: '생명력', bonus: 24, effect: '매 턴 자신의 카드로 처음 HP를 소모하면 공격 준비 +10을 얻는다.' },
  sera: { name: '새벽을 담은 등불', stat: '생명력', bonus: 22, effect: '매 턴 첫 회복 카드로 회복한 아군에게 보호막 6을 부여하고, 파티 망각도를 추가로 12 낮춘다.' },
  elise: { name: '잠든 달의 지팡이', stat: '방어력', bonus: 7, effect: '수면으로 적의 행동을 처음 취소하면 다음 플레이어 턴 시작 시 카드 3장을 추가로 뽑고 행동력 1을 얻는다. 전투당 1회.' },
  edwin: { name: '은제 봉합함', stat: '생명력', bonus: 26, effect: '매 턴 처음 해로운 상태를 정화당한 아군의 HP를 10 회복하고 보호막 5를 부여한다.' },
  mia: { name: '천 마리의 소원함', stat: '방어력', bonus: 9, effect: '매 턴 처음 사용하는 보호막 카드의 보호막이 대상당 7 증가한다.' },
  kain: { name: '마지막 탄환', stat: '공격력', bonus: 9, effect: '매 턴 처음 출혈을 부여한 적에게 출혈 3중첩을 추가하고 고정 피해 5를 준다.' },
  adel: { name: '판결의 저울검', stat: '공격력', bonus: 9, effect: '매 턴 처음 심판 표식을 부여한 적에게 표식 3중첩을 추가한다. 최대 5중첩.' },
  garen: { name: '봉인된 집행검', stat: '공격력', bonus: 11, effect: '매 턴 처음 보호막을 무시하는 공격의 기본 피해가 12 증가한다.' },
  rivea: { name: '속죄자의 사슬', stat: '방어력', bonus: 9, effect: '매 적 턴 첫 반격을 발동하면 현재 HP 비율이 가장 낮은 아군의 HP를 11 회복하고 보호막 5를 부여한다.' },
  lucia: { name: '세계의 여백', stat: '공격력', bonus: 7, effect: '매 턴 처음 카드를 복제하면 카드 2장을 뽑고, 그 사본의 이번 턴 비용을 1 낮춘다. 최저 비용은 0.' },
  moira: { name: '봉인된 금서', stat: '공격력', bonus: 7, effect: '매 턴 처음 취약을 부여한 적에게 취약 지속시간을 2턴 늘리고 약화 1턴을 부여한다.' },
  sion: { name: '훔친 초침', stat: '생명력', bonus: 20, effect: '매 턴 자신의 카드로 처음 행동력을 회복하면 행동력 1을 추가 회복하고 카드 2장을 뽑는다.' },
  erika: { name: '마지막 막의 가면', stat: '방어력', bonus: 7, effect: '매 적 턴 자신의 첫 환영이 소모되면 피해 처리 후 보호막 10과 환영 1중첩을 얻는다.' },
} as const satisfies Record<RosterId, SignatureWeapon>

