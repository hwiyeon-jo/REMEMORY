import { parseSave } from './progress'
import type { Save } from './progress'

const databaseName = 're-memory'
const storeName = 'saves'
const slot = 'campaign'
const localKey = 're-memory.v1'
const timestampKey = 're-memory.saved-at'

interface Snapshot { raw: string; updatedAt: number }
type Candidate = { save?: Save; updatedAt: number; invalid: boolean }
type StorageState = 'ok' | 'invalid' | 'unavailable'

let connection: Promise<IDBDatabase> | undefined
function openDatabase() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); connection = undefined }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('저장 데이터베이스가 다른 탭에서 사용 중입니다.'))
  }).catch(error => { connection = undefined; throw error })
  return connection
}

async function readDatabase(slot: string): Promise<Snapshot | undefined> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName).objectStore(storeName).get(slot)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function decode(snapshot: Snapshot | undefined): Candidate {
  if (!snapshot) return { updatedAt: 0, invalid: false }
  const save = typeof snapshot.raw === 'string' ? parseSave(snapshot.raw) : null
  return { save: save ?? undefined, updatedAt: Number.isSafeInteger(snapshot.updatedAt) ? snapshot.updatedAt : 0, invalid: !save }
}

export function createSaveDatabase(empty: Save, account?: string) {
  const suffix = account ? '.account.' + account : ''
  const saveSlot = slot + suffix
  const saveKey = localKey + suffix
  const savedAtKey = timestampKey + suffix
  let timestamp = 0

  async function commit(snapshot: Snapshot) {
    const db = await openDatabase()
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      const store = transaction.objectStore(storeName)
      const request = store.get(saveSlot)
      request.onsuccess = () => {
        if (!request.result || !(request.result.updatedAt > snapshot.updatedAt)) store.put(snapshot, saveSlot)
      }
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
    })
  }

  function mirror(snapshot: Snapshot) {
    try {
      localStorage.setItem(saveKey, snapshot.raw)
      localStorage.setItem(savedAtKey, String(snapshot.updatedAt))
      return true
    } catch {
      return false
    }
  }

  async function load(): Promise<{ save: Save; storage: StorageState }> {
    let local = decode(undefined)
    let localAvailable = false
    try {
      const raw = localStorage.getItem(saveKey)
      if (raw !== null) local = decode({ raw, updatedAt: Number(localStorage.getItem(savedAtKey)) })
      localAvailable = true
    } catch {
      // IndexedDB can still be available.
    }

    let persisted = decode(undefined)
    let databaseAvailable = false
    try {
      persisted = decode(await readDatabase(saveSlot))
      databaseAvailable = true
    } catch {
      // The synchronous mirror is available as a fallback on restricted browsers.
    }
    timestamp = Math.max(local.updatedAt, persisted.updatedAt)
    const chosen = local.save && (!persisted.save || local.updatedAt > persisted.updatedAt) ? local : persisted
    if (!chosen.save) {
      return { save: empty, storage: local.invalid || persisted.invalid ? 'invalid' : databaseAvailable || localAvailable ? 'ok' : 'unavailable' }
    }
    const snapshot = { raw: JSON.stringify(chosen.save), updatedAt: chosen.updatedAt }
    if (chosen === local && databaseAvailable) await commit(snapshot).catch(() => undefined)
    mirror(snapshot)
    return { save: chosen.save, storage: 'ok' }
  }

  function write(save: Save) {
    timestamp = Math.max(Date.now(), timestamp + 1)
    const snapshot = { raw: JSON.stringify(save), updatedAt: timestamp }
    const mirrored = mirror(snapshot)
    return commit(snapshot).then(() => true, () => mirrored)
  }

  return { load, write }
}
