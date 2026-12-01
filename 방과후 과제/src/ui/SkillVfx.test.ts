import { assets } from '../data/assets'
import { expect, it } from 'vitest'
import { rosterIds } from '../data/roster'
import { cinematicSequences } from '../data/ultimateDirection'
import { cardEffectStartTime, cardImpactDelayMs, cardSequenceTime, cardVfxPresentation, cinematicLead } from './SkillVfx'

it('16명 모두 전용 필살기 시네마틱과 유효한 포즈 타임라인을 가진다', () => {
  for (const hero of rosterIds) {
    const sequence = cinematicSequences[hero]
    expect(sequence).toBeDefined()
    expect(sequence?.duration).toBe(6000)
    expect(sequence?.poses[0].at).toBe(0)
    expect(sequence?.poses.every((pose, index, poses) =>
      index === 0 || (poses[index - 1].at < pose.at && pose.at < sequence.duration))).toBe(true)
  }
})
it('이안은 기존 컷인 다음에 6초 시네마틱을 재생하고 피니시에서 피격을 표시한다', () => {
  const id = 'ian_skill3'
  const sequence = cinematicSequences.ian
  expect(sequence?.cardCount).toBe(13)
  expect(sequence?.poses).toHaveLength(16)
  expect(sequence?.phases).toEqual([0, 800, 2000, 3500, 4800])
  expect(cinematicLead(id)).toBe(2550)
  expect(cardSequenceTime(id)).toBe(9190)
  expect(cardEffectStartTime(id)).toBe(8550)
  expect(cardImpactDelayMs(id)).toBe(8550)
})


it('레아의 합창은 12개 포즈로 재생되고 전투 복귀 시 피해를 표시한다', () => {
  const id = 'lea_skill3'
  expect(cinematicSequences.lea?.poses).toHaveLength(12)
  expect(cinematicSequences.lea?.theme).toBe('chorus')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
  expect(cardSequenceTime(id) - cardImpactDelayMs(id)).toBe(640)
})


it('노아는 16개 포즈의 반사 시퀀스 뒤에 전장에서 적중한다', () => {
  const id = 'noah_skill3'
  expect(cinematicSequences.noah?.poses).toHaveLength(16)
  expect(cinematicSequences.noah?.theme).toBe('mirror')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('베라는 18개 포즈의 횡베기 연출 뒤에 전장에서 적중한다', () => {
  const id = 'vera_skill3'
  expect(cinematicSequences.vera?.poses).toHaveLength(18)
  expect(cinematicSequences.vera?.theme).toBe('oath')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('세라는 12개 포즈의 개화 시네마틱 뒤에 아군 지원 연출을 재생한다', () => {
  const id = 'sera_skill3'
  expect(cinematicSequences.sera?.poses).toHaveLength(12)
  expect(cinematicSequences.sera?.theme).toBe('bloom')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('엘리제의 자장가는 12개 포즈의 시네마틱 뒤에 전장으로 돌아온다', () => {
  expect(cinematicSequences.elise?.poses).toHaveLength(12)
  expect(cinematicSequences.elise?.theme).toBe('lullaby')
  expect(cardImpactDelayMs('elise_skill3') - cinematicLead('elise_skill3')).toBe(6000)
})


it('에드윈은 12개 포즈의 정화 시네마틱 뒤 아군 지원 연출을 표시한다', () => {
  const id = 'edwin_skill3'
  expect(cinematicSequences.edwin?.poses).toHaveLength(12)
  expect(cinematicSequences.edwin?.returnTarget).toBe('allies')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('미아는 14개 포즈의 종이학 시네마틱 뒤 아군에게 보호 효과를 표시한다', () => {
  expect(cinematicSequences.mia?.poses).toHaveLength(14)
  expect(cinematicSequences.mia?.returnTarget).toBe('allies')
  expect(cardImpactDelayMs('mia_skill3') - cinematicLead('mia_skill3')).toBe(6000)
})


it('카인은 14개 포즈의 단발 집행 시네마틱 뒤 전장에 적중한다', () => {
  const id = 'kain_skill3'
  expect(cinematicSequences.kain?.poses).toHaveLength(14)
  expect(cinematicSequences.kain?.theme).toBe('execution')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('아델은 12개 포즈의 선고 시네마틱 뒤 전장에 적중한다', () => {
  const id = 'adel_skill3'
  expect(cinematicSequences.adel?.poses).toHaveLength(12)
  expect(cinematicSequences.adel?.theme).toBe('verdict')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('가렌은 20개 포즈의 한 번의 낙하 시퀀스 뒤 전장에 적중한다', () => {
  const id = 'garen_skill3'
  expect(cinematicSequences.garen?.poses).toHaveLength(20)
  expect(cinematicSequences.garen?.theme).toBe('greatsword')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('리베아는 16개 포즈의 봉인 연출 후 적 피격과 아군 보호를 함께 표시한다', () => {
  const id = 'rivea_skill3'
  expect(cinematicSequences.rivea?.poses).toHaveLength(16)
  expect(cinematicSequences.rivea?.returnTarget).toBe('both')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('루시아는 14개 포즈의 공간 재기록 시네마틱 뒤 전장에 적중한다', () => {
  const id = 'lucia_skill3'
  expect(cinematicSequences.lucia?.poses).toHaveLength(14)
  expect(cinematicSequences.lucia?.theme).toBe('rewrite')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('모이라는 14개 포즈의 금서 시네마틱 뒤 전장에 적중한다', () => {
  const id = 'moira_skill3'
  expect(cinematicSequences.moira?.poses).toHaveLength(14)
  expect(cinematicSequences.moira?.theme).toBe('grimoire')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('시온은 14개 포즈의 시간 정지 시네마틱 뒤 전장에 적중한다', () => {
  const id = 'sion_skill3'
  expect(cinematicSequences.sion?.poses).toHaveLength(14)
  expect(cinematicSequences.sion?.theme).toBe('timestop')
  expect(cardImpactDelayMs(id) - cinematicLead(id)).toBe(6000)
})


it('일반 카드의 적중을 실제 시전 위치에 맞춘다', () => {
  expect(cardVfxPresentation('ian_attack').kind).toBe('melee')
  expect(cardImpactDelayMs('ian_attack')).toBe(cardEffectStartTime('ian_attack'))
  expect(cardVfxPresentation('mia_attack').kind).toBe('projectile')
  expect(cardImpactDelayMs('mia_attack')).toBeGreaterThan(cardEffectStartTime('mia_attack'))
  expect(cardVfxPresentation('sera_skill1').kind).toBe('support')
  expect(cardVfxPresentation('adel_skill2').kind).toBe('mark')
  expect(cardVfxPresentation('ian_skill2').kind).toBe('self')
})

it('16명의 스킬 1·2에 각자 독립적인 전투 이펙트 일러스트가 있다', () => {
  const paths = rosterIds.flatMap(id => [1, 2].map(slot => assets['card_skill_motif_' + id + '_skill' + slot]))
  expect(paths.every(path => path?.startsWith('battle/skill-motifs/'))).toBe(true)
  expect(new Set(paths).size).toBe(32)
})
