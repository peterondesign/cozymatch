import { hashRecoveryCode, normalizeRecoveryCode, type SceneId } from './gameData'
import type { CloudSaveSnapshot } from './gameStore'

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export function isSupabaseConfigured(): boolean {
  // Unit tests never talk to the real backend
  if (import.meta.env.MODE === 'test') return false
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

async function callRpc<T>(
  fnName: string,
  body: Record<string, unknown>,
  options?: { keepalive?: boolean },
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Cloud sync is not configured yet.' }
  }
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      keepalive: options?.keepalive,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText)
      return { ok: false, error: text || `HTTP ${response.status}` }
    }
    const text = await response.text()
    const data = text ? (JSON.parse(text) as T) : (null as T)
    return { ok: true, data }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function syncSaveToCloud(
  recoveryCode: string,
  snapshot: CloudSaveSnapshot,
  options?: { keepalive?: boolean },
) {
  const codeHash = await hashRecoveryCode(recoveryCode)
  return callRpc<string>('upsert_player_save', {
    p_code_hash: codeHash,
    p_display_name: snapshot.playerName,
    p_avatar_id: snapshot.avatarId,
    p_current_level: snapshot.currentLevel,
    p_current_scene: snapshot.currentScene,
    p_gold_balance: snapshot.grocer.coins,
    p_game_state: snapshot,
  }, options)
}

export type RestoredRow = {
  player_id: string
  display_name: string
  avatar_id: string
  current_level: number
  current_scene: SceneId
  gold_balance: number
  game_state: Partial<CloudSaveSnapshot>
  updated_at: string
}

export async function restoreSaveFromCloud(rawCode: string): Promise<{ ok: true; row: RestoredRow; normalizedCode: string } | { ok: false; error: string }> {
  const normalizedCode = normalizeRecoveryCode(rawCode)
  if (normalizedCode.length < 8) {
    return { ok: false, error: 'Please enter a valid recovery code.' }
  }
  const codeHash = await hashRecoveryCode(normalizedCode)
  const result = await callRpc<RestoredRow[]>('restore_player_save', { p_code_hash: codeHash })
  if (!result.ok) return result
  const row = Array.isArray(result.data) ? result.data[0] : null
  if (!row) {
    return { ok: false, error: 'No café found for that recovery code.' }
  }
  return { ok: true, row, normalizedCode }
}

export async function recordCloudGoldEarning(recoveryCode: string, amount: number, source = 'cafe_order') {
  if (amount <= 0 || !isSupabaseConfigured()) return
  const codeHash = await hashRecoveryCode(recoveryCode)
  await callRpc<void>('record_gold_earning', {
    p_code_hash: codeHash,
    p_amount: Math.round(amount),
    p_source: source,
  })
}

export type CloudLeaderboardRow = {
  player_id: string
  display_name: string
  avatar_id: string
  current_level: number
  gold_earned: number
}

export async function fetchCloudLeaderboard(windowHours: 24 | 168) {
  return callRpc<CloudLeaderboardRow[]>('get_leaderboard', { p_window_hours: windowHours })
}
