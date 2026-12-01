import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'
import { story } from '../data/story'
import { cardAudioSlots, musicAssets, registeredSkillSound, soundAssets } from '../data/audio'
import { useGame } from '../store'
import { battleSounds, cardDrawIntervalMs, cardSoundDelay, musicForRoute, sharedSkillSounds, skillSoundCue, storyLocationSound } from './audioEvents'
import { enemyFallDuration, enemyFallStart } from './BattleSprite'
import { defaultAudioSettings, gameAudio, getAudioSettings, setAudioSettings, subscribeAudioSettings } from './audioManager'

export function AudioSystem() {
  const { pathname } = useLocation()
  const node = useGame(state => state.save.progress?.nodeId)
  const battle = useGame(state => state.battle)
  const partyKey = battle?.allies.map(unit => unit.id).join(',')
  useEffect(() => {
    for (const owner of partyKey?.split(',') ?? []) {
      for (const slot of cardAudioSlots) {
        const id = registeredSkillSound(owner + '_' + slot)
        if (id) gameAudio.preloadEffect(id)
      }
    }
  }, [partyKey])
  const entry = node ? story[node] : undefined
  const music = musicForRoute(pathname, entry, battle)
  const locationSound = pathname === '/play' ? storyLocationSound(entry) : undefined
  const locationKey = locationSound ? entry?.background : undefined
  const lastLocation = useRef<typeof locationKey>(undefined)
  useEffect(() => gameAudio.setMusic(music), [music])
  useEffect(() => {
    if (locationSound && locationKey !== lastLocation.current) gameAudio.play(locationSound)
    lastLocation.current = locationKey
  }, [locationKey, locationSound])
  useEffect(() => {
    const timers = new Set<number>()
    let previous = useGame.getState().battle
    const dispatchBattleSounds = (after: typeof previous) => {
      if (after === previous) return
      const before = previous
      previous = after
      if (pathname !== '/play' || !after) return
      const sounds = battleSounds(before, after)
      if (!sounds.length) return
      const reduced = useGame.getState().save.settings.reducedMotion ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const played = after.motion && after.motion.serial !== before?.motion?.serial ? after.motion : null
      const victoryDelay = !reduced && after.result === 'victory' && before?.result !== 'victory'
        ? enemyFallStart(after.motion) + Math.max(0, ...after.enemies.map(enemyFallDuration)) : 0
      const skill = played ? skillSoundCue(played.animationId, reduced) : undefined
      const hasSkillSound = skill && !!soundAssets[skill.id]
      if (hasSkillSound && reduced) sounds.push(skill.id)
      let draw = 0
      for (const sound of sounds) {
        if (hasSkillSound && sharedSkillSounds.has(sound)) continue
        let delay = played ? cardSoundDelay(played.animationId, sound, reduced) : 0
        if (sound === 'card_draw') delay = draw++ * cardDrawIntervalMs
        if (sound === 'battle_win') delay = victoryDelay
        if (sound === skill?.id) delay = skill.delay
        if (delay === 0) gameAudio.play(sound)
        else {
          const timer = window.setTimeout(() => {
            timers.delete(timer)
            gameAudio.play(sound)
          }, delay)
          timers.add(timer)
        }
      }
    }
    const unsubscribe = useGame.subscribe(state => dispatchBattleSounds(state.battle))
    // A battle can be initialized by the formation screen before routing to /play.
    if (pathname === '/play' && previous?.turn === 1 && !previous.motion) {
      const startingBattle = previous
      previous = null
      dispatchBattleSounds(startingBattle)
    }
    return () => {
      unsubscribe()
      timers.forEach(window.clearTimeout)
    }
  }, [pathname])
  useEffect(() => {
    const unlock = (event: Event) => { if (event.isTrusted) gameAudio.unlock() }
    document.addEventListener('click', unlock, true)
    document.addEventListener('keydown', unlock, true)
    return () => {
      document.removeEventListener('click', unlock, true)
      document.removeEventListener('keydown', unlock, true)
    }
  }, [])
  return null
}

const audioChannels = { master: '전체 음량', bgm: '배경음악 음량', sfx: '효과음 음량' } as const

export function AudioSettingsPanel() {
  const settings = useSyncExternalStore(subscribeAudioSettings, getAudioSettings)
  const available = Object.values(musicAssets).some(Boolean)
  return <fieldset className="audio-settings">
    <legend>오디오</legend>
    {(Object.keys(audioChannels) as (keyof typeof audioChannels)[]).map(channel => <div key={channel} className="audio-setting-row">
      <label htmlFor={'audio-' + channel}>{audioChannels[channel]}</label>
      <input id={'audio-' + channel} type="range" min="0" max="100" value={settings[channel]}
        onChange={event => setAudioSettings({ [channel]: event.target.valueAsNumber })} />
      <output htmlFor={'audio-' + channel}>{settings[channel]}%</output>
    </div>)}
    <label className="audio-mute"><input type="checkbox" checked={settings.muted}
      onChange={event => setAudioSettings({ muted: event.target.checked })} /> 전체 음소거</label>
    <button type="button" onClick={() => setAudioSettings(defaultAudioSettings)}>오디오 설정 초기화</button>
    {!available && <p className="muted">등록된 음원 없음</p>}
  </fieldset>
}
