const prefix = 're-memory.account.'
const legacyOwnerKey = 're-memory.legacy-owner'
const sessionKey = 're-memory.session'
const previewAdminEnabled = import.meta.env.VITE_PUBLIC_DEPLOY !== 'true'
export const adminAccountId = '__local_preview_admin__'
const encoder = new TextEncoder()
const toHex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')

interface Account { salt: string; verifier: string }
export interface AccountInput {
  mode: 'login' | 'register'
  username: string
  password: string
  nickname: string
  importLegacy: boolean
}

async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 600_000, hash: 'SHA-256',
  }, key, 256)
  return toHex(new Uint8Array(bits))
}

export function activeAccount() {
  try {
    const username = sessionStorage.getItem(sessionKey)
    return username && ((previewAdminEnabled && username === adminAccountId) || localStorage.getItem(prefix + username)) ? username : null
  } catch {
    return null
  }
}

export function setActiveAccount(username: string | null) {
  if (username) sessionStorage.setItem(sessionKey, username)
  else sessionStorage.removeItem(sessionKey)
}

export function canImportLegacy() {
  try { return localStorage.getItem(legacyOwnerKey) === null }
  catch { return false }
}

export async function accessAccount(input: AccountInput, initialize: (username: string, importLegacy: boolean) => Promise<void>) {
  const username = input.username.trim().toLowerCase()
  if (username === adminAccountId || !/^[a-z0-9_]{3,24}$/.test(username)) throw new Error('사용할 수 없는 아이디입니다. 영문, 숫자, 밑줄로 3~24자 입력해 주세요.')
  if (previewAdminEnabled && input.mode === 'login' && username === 'test' && input.password === '1234') return adminAccountId
  const key = prefix + username
  const raw = localStorage.getItem(key)
  if (input.mode === 'login') {
    const account: Account | null = raw ? JSON.parse(raw) : null
    if (!account || await derive(input.password, account.salt) !== account.verifier) throw new Error('아이디 또는 비밀번호를 확인해 주세요.')
    return username
  }
  if (input.password.length < 8 || input.password.length > 128) throw new Error('비밀번호는 8~128자로 입력해 주세요.')
  if (raw) throw new Error('이미 사용 중인 아이디입니다.')
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
  const verifier = await derive(input.password, salt)
  const register = async () => {
    if (localStorage.getItem(key)) throw new Error('이미 사용 중인 아이디입니다.')
    if (input.importLegacy && !canImportLegacy()) throw new Error('기존 기록은 이미 계정에 연결되었습니다.')
    await initialize(username, input.importLegacy)
    localStorage.setItem(key, JSON.stringify({ salt, verifier } satisfies Account))
    if (input.importLegacy) localStorage.setItem(legacyOwnerKey, username)
    return username
  }
  return navigator.locks ? navigator.locks.request(prefix + 'register', register) : register()
}

