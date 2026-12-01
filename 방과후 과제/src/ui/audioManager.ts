import { musicAssets, soundAssets, soundGroups } from '../data/audio'
import type { AudioAsset, MusicId, SoundId } from '../data/audio'

export const defaultAudioSettings = { master: 80, bgm: 35, sfx: 60, muted: false }
export type AudioSettings = typeof defaultAudioSettings
const storageKey = 're-memory.audio.v1'
const maxEffects = 5
const fadeMilliseconds = 850

export function readAudioSettings(storage: Pick<Storage, 'getItem'>): AudioSettings {
  try {
    const saved = JSON.parse(storage.getItem(storageKey) ?? 'null')
    if (!saved || typeof saved !== 'object') return defaultAudioSettings
    const percent = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value)
      ? Math.round(Math.min(100, Math.max(0, value))) : fallback
    return { master: percent(saved.master, 80), bgm: percent(saved.bgm, 35),
      sfx: percent(saved.sfx, 60), muted: saved.muted === true }
  } catch {
    return defaultAudioSettings
  }
}

type Output = { source: MediaElementAudioSourceNode; gain: GainNode }
type Playback = { element: HTMLAudioElement; asset: AudioAsset; level: number; target: number; output?: Output }

export class AudioManager {
  private settings = defaultAudioSettings
  private unlocked = false
  private cue?: MusicId
  private music?: Playback
  private musicScale = 1
  private tracks = new Set<Playback>()
  private effects = new Set<Playback>()
  private broken = new Set<string>()
  private playedAt = new Map<SoundId, number>()
  private preloadedClick?: Playback
  private preloadedEffects = new Map<SoundId, Playback>()
  private fade?: ReturnType<typeof setInterval>

  constructor(
    private sounds: Partial<Record<SoundId, AudioAsset>> = soundAssets,
    private musicLibrary: Partial<Record<MusicId, AudioAsset>> = musicAssets,
    private createAudio = (url: string) => new Audio(url),
    private now = () => Date.now(),
    private output?: { unlock: () => void; connect: (element: HTMLAudioElement) => Output | undefined },
  ) {}

  configure(settings: AudioSettings) {
    this.settings = settings
    for (const effect of this.effects) this.volume(effect, 'sfx')
    for (const track of this.tracks) this.volume(track, 'bgm')
  }

  unlock() {
    this.unlocked = true
    this.output?.unlock()
    this.startMusic()
  }

  preloadClick() {
    const asset = this.sounds.ui_click
    if (this.preloadedClick || !asset || this.broken.has(asset.url)) return
    // Connect to the active output at playback time, after browser unlock.
    this.preloadedClick = this.create(asset, 1, false)
    if (this.preloadedClick) this.preloadedClick.element.preload = 'auto'
  }

  preloadEffect(id: SoundId) {
    const asset = this.sounds[id]
    if (!asset || this.preloadedEffects.has(id) || this.broken.has(asset.url)) return
    if (this.preloadedEffects.size >= 24) {
      const oldest = this.preloadedEffects.keys().next().value
      if (oldest) this.preloadedEffects.delete(oldest)
    }
    const playback = this.create(asset, 1, false)
    if (!playback) return
    playback.element.preload = 'auto'
    this.preloadedEffects.set(id, playback)
  }

  setMusic(cue?: MusicId) {
    if (cue === this.cue) return
    this.cue = cue
    const next = cue ? this.musicLibrary[cue] : undefined
    if (this.music && next && this.music.asset.url === next.url) {
      this.music.asset = next
      this.volume(this.music, 'bgm')
      return
    }
    if (this.music) this.music.target = 0
    this.music = undefined
    this.startMusic()
    this.fadeTracks()
  }

  duckMusic(scale: number) {
    this.musicScale = scale
    for (const track of this.tracks) this.volume(track, 'bgm')
    return () => {
      this.musicScale = 1
      for (const track of this.tracks) this.volume(track, 'bgm')
    }
  }

  play(id: SoundId) {
    const asset = this.sounds[id]
    if (!this.unlocked || !asset || this.broken.has(asset.url) || this.settings.muted ||
      !this.settings.master || !this.settings.sfx) return
    const now = this.now()
    if (now - (this.playedAt.get(id) ?? -Infinity) < asset.cooldown) return
    if (this.effects.size >= maxEffects) {
      const oldest = this.effects.values().next().value
      if (oldest) this.stop(oldest)
    }
    const cached = id === 'ui_click' ? this.preloadedClick : this.preloadedEffects.get(id)
    if (cached) {
      if (id === 'ui_click') this.preloadedClick = undefined
      else this.preloadedEffects.delete(id)
      cached.output = this.output?.connect(cached.element)
    }
    const effect = cached ?? this.create(asset, 1)
    if (!effect) return
    this.playedAt.set(id, now)
    this.effects.add(effect)
    effect.element.addEventListener('ended', () => this.stop(effect), { once: true })
    for (const active of this.effects) this.volume(active, 'sfx')
    this.start(effect)
    if (cached && id === 'ui_click') this.preloadClick()
    else if (cached) this.preloadEffect(id)
    return () => { if (this.effects.has(effect)) this.stop(effect) }
  }

  private create(asset: AudioAsset, level: number, connect = true): Playback | undefined {
    try {
      const element = this.createAudio(asset.url)
      const playback = { element, asset, level, target: 1, output: connect ? this.output?.connect(element) : undefined }
      element.addEventListener('error', () => {
        this.broken.add(asset.url)
        this.stop(playback)
      }, { once: true })
      return playback
    } catch {
      this.broken.add(asset.url)
    }
  }

  private start(playback: Playback) {
    const failed = (error: unknown) => {
      const name = error instanceof Error ? error.name : ''
      if (name !== 'NotAllowedError' && name !== 'AbortError') this.broken.add(playback.asset.url)
      this.stop(playback)
    }
    try { void playback.element.play().catch(failed) } catch (error) { failed(error) }
  }

  private startMusic() {
    const asset = this.cue && this.musicLibrary[this.cue]
    if (!this.unlocked || !asset || this.music || this.broken.has(asset.url)) return
    const track = this.create(asset, 0)
    if (!track) return
    track.element.loop = true
    this.music = track
    this.tracks.add(track)
    this.volume(track, 'bgm')
    this.start(track)
    this.fadeTracks()
  }

  private fadeTracks() {
    if (!this.tracks.size || this.fade) return
    let previous = this.now()
    this.fade = setInterval(() => {
      const now = this.now()
      const step = Math.max(0, now - previous) / fadeMilliseconds
      previous = now
      for (const track of this.tracks) {
        track.level = track.target ? Math.min(1, track.level + step) : Math.max(0, track.level - step)
        this.volume(track, 'bgm')
        if (!track.target && !track.level) this.stop(track)
      }
      if ([...this.tracks].every(track => track.level === track.target)) {
        clearInterval(this.fade)
        this.fade = undefined
      }
    }, 32)
  }

  private volume(playback: Playback, channel: 'bgm' | 'sfx') {
    const mix = channel === 'sfx' ? Math.min(.62, .9 / this.effects.size) : this.musicScale
    const volume = this.settings.muted ? 0 :
      this.settings.master * this.settings[channel] / 10000 * playback.asset.gain * playback.level * mix
    if (playback.output) playback.output.gain.gain.value = volume
    else {
      playback.element.volume = volume
      playback.element.muted = volume === 0
    }
  }

  private stop(playback: Playback) {
    if (this.effects.delete(playback)) for (const effect of this.effects) this.volume(effect, 'sfx')
    this.tracks.delete(playback)
    if (this.music === playback) this.music = undefined
    playback.element.pause()
    playback.output?.source.disconnect()
    playback.output?.gain.disconnect()
  }
}

// A Web Audio gain node supports level changes on mobile browsers that ignore element.volume.
// The desktop file:// build uses native media playback because local media may be cross-origin to Web Audio.
let context: AudioContext | undefined
const webAudioOutput = {
  unlock() {
    if (!Object.values(soundAssets).some(Boolean) && !Object.values(musicAssets).some(Boolean)) return
    if (typeof AudioContext === 'undefined' || !/^https?:$/.test(location.protocol)) return
    try {
      context ??= new AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => { /* Retry on the next gesture. */ })
    } catch { /* Native media playback is still available. */ }
  },
  connect(element: HTMLAudioElement) {
    if (!context) return
    try {
      const gain = context.createGain()
      const source = context.createMediaElementSource(element)
      source.connect(gain)
      gain.connect(context.destination)
      return { source, gain }
    } catch { /* Native media playback is still available. */ }
  },
}
const activeEffects: SoundId[] = [...soundGroups.battle, 'story_door', 'story_page', 'story_bell']
export const gameAudio = new AudioManager(
  Object.fromEntries(activeEffects.map(id => [id, soundAssets[id]])),
  undefined, undefined, undefined, webAudioOutput,
)
let settings = (() => {
  try { return readAudioSettings(window.localStorage) } catch { return defaultAudioSettings }
})()
gameAudio.configure(settings)
const listeners = new Set<() => void>()
export const getAudioSettings = () => settings
export function subscribeAudioSettings(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function setAudioSettings(patch: Partial<AudioSettings>) {
  settings = { ...settings, ...patch }
  gameAudio.configure(settings)
  try { window.localStorage.setItem(storageKey, JSON.stringify(settings)) } catch { /* Can still adjust in this tab. */ }
  listeners.forEach(listener => listener())
}
