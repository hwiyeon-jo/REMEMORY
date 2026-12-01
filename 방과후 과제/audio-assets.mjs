import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const audioFile = /^(bgm|ui|gacha|equipment|character|battle|ambience)\/[a-z][a-z0-9_]*\.(ogg|mp3|wav|m4a|flac|aac|opus)$/
const required = ['file', 'originalName', 'url', 'creator', 'license', 'downloaded']

function audioFiles(directory, relative = '') {
  if (!existsSync(directory)) return []
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === '.gitkeep') return []
    const file = relative + entry.name
    return entry.isDirectory() ? audioFiles(resolve(directory, entry.name), file + '/') : [file]
  })
}

export default function audioAssets() {
  return {
    name: 'licensed-game-audio',
    config({ root, publicDir }, { command }) {
      const directory = resolve(root ?? process.cwd(), typeof publicDir === 'string' ? publicDir : 'public', 'assets/audio')
      const entries = JSON.parse(readFileSync(new URL('./docs/AUDIO_LICENSES.json', import.meta.url), 'utf8'))
      const licensed = new Set()
      for (const entry of entries) {
        if (!entry || !required.every(key => typeof entry[key] === 'string' && entry[key].trim()) ||
            !audioFile.test(entry.file) || typeof entry.attributionRequired !== 'boolean' || licensed.has(entry.file)) {
          throw new Error('Check the entries in docs/AUDIO_LICENSES.json.')
        }
        licensed.add(entry.file)
      }
      const files = audioFiles(directory)
      const unlicensed = files.filter(file => !licensed.has(file))
      if (command === 'build' && unlicensed.length) throw new Error('Unregistered audio files: ' + unlicensed.join(', '))
      return { define: { __LICENSED_AUDIO_FILES__: JSON.stringify(files.filter(file => licensed.has(file))) } }
    },
  }
}
