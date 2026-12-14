import {
  hashRecoveryCode,
  normalizeRecoveryCode,
  type SceneId,
} from "./gameData";
import { getMarketingInfo } from "./marketingInfo";
import { hasNewerTransactions, mergeRiverside } from "./riverside";
import type {
  CloudSaveSnapshot,
  EquippedUpgrades,
} from "./gameStore";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "");
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

export function isSupabaseConfigured(): boolean {
  // Unit tests never talk to the real backend
  if (import.meta.env.MODE === "test") return false;
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

async function callRpc<T>(
  fnName: string,
  body: Record<string, unknown>,
  options?: { keepalive?: boolean },
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Cloud sync is not configured yet." };
  }
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      keepalive: options?.keepalive,
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText);
      return { ok: false, error: text || `HTTP ${response.status}` };
    }
    const text = await response.text();
    const data = text ? (JSON.parse(text) as T) : (null as T);
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function playerHasPro(recoveryCode: string) {
  const result = await callRpc<boolean>("player_has_pro", {
    p_code_hash: await hashRecoveryCode(recoveryCode),
  });
  if (!result.ok) throw new Error(result.error);
  if (typeof result.data !== "boolean") throw new Error("Unexpected PRO ownership response.");
  return result.data;
}

export async function syncSaveToCloud(
  recoveryCode: string,
  snapshot: CloudSaveSnapshot,
  options?: { keepalive?: boolean },
) {
  const codeHash = await hashRecoveryCode(recoveryCode);
  const existing = await callRpc<RestoredRow[]>("restore_player_save", {
    p_code_hash: codeHash,
  });
  if (!existing.ok) return existing;

  const remoteRow = Array.isArray(existing.data) ? existing.data[0] : null;
  let remoteSnapshot: Partial<CloudSaveSnapshot> | null = null;
  let remoteUpdatedAt: number | undefined;
  if (remoteRow) {
    remoteUpdatedAt = Number.isNaN(Date.parse(remoteRow.updated_at))
      ? undefined
      : Date.parse(remoteRow.updated_at);
    remoteSnapshot = {
      ...(remoteRow.game_state ?? {}),
      onboarded: remoteRow.game_state?.onboarded ?? true,
      playerName: remoteRow.display_name,
      avatarId: remoteRow.avatar_id,
      currentLevel: remoteRow.current_level,
      currentScene: remoteRow.current_scene,
      grocer:
        remoteRow.game_state?.grocer ??
        (remoteRow.gold_balance !== undefined
          ? {
              coins: remoteRow.gold_balance,
              pantry: {},
            }
          : undefined),
      syncUpdatedAt:
        remoteRow.game_state?.syncUpdatedAt ?? remoteUpdatedAt,
    };
  }

  const localSnapshot = {
    ...snapshot,
    syncUpdatedAt: snapshot.syncUpdatedAt ?? 0,
  };
  const merged = mergeSaveSnapshots(localSnapshot, remoteSnapshot, {
    displayName: remoteRow?.display_name,
    avatarId: remoteRow?.avatar_id,
    currentLevel: remoteRow?.current_level,
    currentScene: remoteRow?.current_scene,
    goldBalance: remoteRow?.gold_balance,
    syncUpdatedAt: remoteUpdatedAt,
  });

  const upserted = await callRpc<string>(
    "upsert_player_save",
    {
      p_code_hash: codeHash,
      p_display_name: merged.playerName,
      p_avatar_id: merged.avatarId,
      p_current_level: merged.currentLevel,
      p_current_scene: merged.currentScene,
      p_gold_balance: merged.grocer.coins,
      p_game_state: merged,
      p_marketing: getMarketingInfo(),
    },
    options,
  );
  if (!upserted.ok) return upserted;
  return { ...upserted, snapshot: merged };
}

export async function savePlayerEmail(
  recoveryCode: string,
  rawEmail: string,
  marketingOptIn = true,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Cloud sync is not configured yet." };
  }
  const codeHash = await hashRecoveryCode(recoveryCode);
  const res = await callRpc<boolean>("save_player_email", {
    p_code_hash: codeHash,
    p_email: email,
    p_marketing_opt_in: marketingOptIn,
  });
  if (!res.ok) return res;
  return { ok: true };
}

export type RestoredRow = {
  player_id: string;
  display_name: string;
  avatar_id: string;
  current_level: number;
  current_scene: SceneId;
  gold_balance: number;
  game_state: Partial<CloudSaveSnapshot>;
  updated_at: string;
};

export type SaveMergeMeta = {
  displayName?: string;
  avatarId?: string;
  currentLevel?: number;
  currentScene?: SceneId;
  goldBalance?: number;
  syncUpdatedAt?: number;
  preferRemote?: boolean;
};

const finiteNumber = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

function objectiveProgressRank(progress: unknown): number {
  if (!progress || typeof progress !== "object" || Array.isArray(progress)) return 0;
  return Object.values(progress).reduce(
    (sum, value) => sum + finiteNumber(value),
    0,
  );
}

function saveProgressRank(snapshot: Partial<CloudSaveSnapshot>): number {
  const level = Math.max(1, finiteNumber(snapshot.currentLevel, 1));
  const completed = Array.isArray(snapshot.completedLevels)
    ? snapshot.completedLevels.length
    : 0;
  const objectives = objectiveProgressRank(snapshot.objectiveProgress);
  const playTime = finiteNumber(
    snapshot.totalGameMinutes ?? snapshot.inGameMinutes,
  );
  return level * 1_000_000 + completed * 10_000 + objectives * 100 + playTime;
}

function mergeStringList(
  ...lists: Array<string[] | undefined>
): string[] {
  return [...new Set(lists.flatMap((list) => list ?? []))];
}

function mergeEquippedUpgrades(
  local: EquippedUpgrades | undefined,
  remote: EquippedUpgrades | undefined,
  preferred: EquippedUpgrades | undefined,
): EquippedUpgrades {
  const base = preferred ?? local ?? remote;
  const decor = base?.decor ?? local?.decor ?? remote?.decor ?? [];
  return {
    size:
      preferred?.size ||
      base?.size ||
      local?.size ||
      remote?.size ||
      "size_small",
    decor,
    exterior: preferred?.exterior ?? local?.exterior ?? remote?.exterior ?? null,
    interior: preferred?.interior ?? local?.interior ?? remote?.interior ?? null,
    seating: preferred?.seating ?? local?.seating ?? remote?.seating ?? null,
    lighting: preferred?.lighting ?? local?.lighting ?? remote?.lighting ?? null,
    greenery: preferred?.greenery ?? local?.greenery ?? remote?.greenery ?? null,
  };
}

function mergeEarningsHistory(
  local: CloudSaveSnapshot["earningsHistory"],
  remote: CloudSaveSnapshot["earningsHistory"] | undefined,
) {
  const merged = new Map<
    string,
    CloudSaveSnapshot["earningsHistory"][number]
  >();
  for (const entry of [...(remote ?? []), ...(local ?? [])]) {
    const key = `${entry.at}-${entry.amount}-${entry.source}`;
    if (!merged.has(key)) merged.set(key, entry);
  }
  return [...merged.values()]
    .sort((a, b) => b.at - a.at)
    .slice(0, 300);
}

function mergeObjectiveProgress(
  local: Record<string, number> | undefined,
  remote: Record<string, number> | undefined,
): Record<string, number> {
  const keys = new Set([
    ...Object.keys(local ?? {}),
    ...Object.keys(remote ?? {}),
  ]);
  const merged: Record<string, number> = {};
  for (const key of keys) {
    merged[key] = Math.max(
      finiteNumber(local?.[key]),
      finiteNumber(remote?.[key]),
    );
  }
  return merged;
}

function mergeGardenPlants(
  local: CloudSaveSnapshot["garden"]["plants"],
  remote: CloudSaveSnapshot["garden"]["plants"] | undefined,
) {
  const ids = new Set([
    ...Object.keys(local ?? {}),
    ...Object.keys(remote ?? {}),
  ]);
  const merged: CloudSaveSnapshot["garden"]["plants"] = {} as CloudSaveSnapshot["garden"]["plants"];

  for (const id of ids) {
    const localPlant = local?.[id as keyof typeof local];
    const remotePlant = remote?.[id as keyof typeof remote];
    if (!localPlant && !remotePlant) continue;
    const plant = localPlant && remotePlant
      ? {
          ...localPlant,
          growth: Math.max(localPlant.growth, remotePlant.growth),
          harvested: localPlant.harvested || remotePlant.harvested,
          adsWatched: Math.max(localPlant.adsWatched, remotePlant.adsWatched),
          dueAt: Math.max(localPlant.dueAt, remotePlant.dueAt),
          penalizedDueAt:
            localPlant.penalizedDueAt ?? remotePlant.penalizedDueAt,
          grownAt: Math.max(
            localPlant.grownAt ?? 0,
            remotePlant.grownAt ?? 0,
          ),
          adDay: remotePlant.adDay || localPlant.adDay,
          history: [
            ...new Map(
              [...localPlant.history, ...remotePlant.history].map((entry) => [
                `${entry.at}-${entry.text}-${entry.tone}`,
                entry,
              ]),
            ).values(),
          ]
            .sort((a, b) => b.at - a.at)
            .slice(0, 5),
        }
      : (localPlant ?? remotePlant)!;
    (merged as Record<string, typeof plant>)[id] = plant;
  }
  return merged;
}

/**
 * Merges two snapshots without allowing an older/lagging device to regress progress.
 * Levels, completed milestones, objective counts, upgrades, and earnings are monotonic.
 * The resource state comes from the snapshot with the highest journey progress.
 */
export function mergeSaveSnapshots(
  local: CloudSaveSnapshot,
  remote?: Partial<CloudSaveSnapshot> | null,
  meta: SaveMergeMeta = {},
): CloudSaveSnapshot {
  const remoteSnapshot: Partial<CloudSaveSnapshot> | null = remote
    ? {
        ...remote,
        playerName: meta.displayName ?? remote.playerName ?? local.playerName,
        avatarId: meta.avatarId ?? remote.avatarId ?? local.avatarId,
        currentLevel:
          meta.currentLevel ?? remote.currentLevel ?? local.currentLevel,
        currentScene:
          meta.currentScene ?? remote.currentScene ?? local.currentScene,
        syncUpdatedAt:
          meta.syncUpdatedAt ??
          remote.syncUpdatedAt ??
          finiteNumber(meta.syncUpdatedAt),
        grocer:
          remote.grocer || meta.goldBalance !== undefined
            ? {
                ...(remote.grocer ?? local.grocer),
                coins:
                  meta.goldBalance !== undefined
                    ? Math.max(
                        finiteNumber(meta.goldBalance),
                        remote.grocer?.coins ?? 0,
                      )
                    : remote.grocer?.coins ?? local.grocer.coins,
              }
            : undefined,
      }
    : null;

  const remoteRank = remoteSnapshot
    ? saveProgressRank(remoteSnapshot)
    : -1;
  const localRank = saveProgressRank(local);
  const localSync = finiteNumber(local.syncUpdatedAt);
  const remoteSync = finiteNumber(remoteSnapshot?.syncUpdatedAt);
  // A stale ticket or market snapshot must not undo the corresponding payout or debit.
  const localAhead = hasNewerTransactions(local.riverside, remoteSnapshot?.riverside);
  const remoteAhead = hasNewerTransactions(remoteSnapshot?.riverside, local.riverside);
  const remoteWins = remoteAhead !== localAhead ? remoteAhead :
    meta.preferRemote === true || remoteRank > localRank ||
    (remoteRank === localRank && remoteSync > localSync);
  const preferred = remoteWins ? remoteSnapshot : local;
  const base = remoteWins
    ? ({ ...local, ...remoteSnapshot } as CloudSaveSnapshot)
    : local;

  const winnerGrocer = remoteWins
    ? remoteSnapshot?.grocer ?? local.grocer
    : local.grocer;
  const winnerGarden = remoteWins
    ? remoteSnapshot?.garden ?? local.garden
    : local.garden;
  const winnerAudio = remoteWins
    ? remoteSnapshot?.audio ?? local.audio
    : local.audio;

  const completedLevels = mergeStringList(
    local.completedLevels?.map(String),
    remoteSnapshot?.completedLevels?.map(String),
  )
    .map(Number)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  const ownedUpgrades = mergeStringList(
    local.ownedUpgrades,
    remoteSnapshot?.ownedUpgrades,
  );

  const currentLevel = Math.max(
    1,
    finiteNumber(local.currentLevel, 1),
    finiteNumber(remoteSnapshot?.currentLevel, 1),
  );

  const currentScene =
    base.currentScene ??
    remoteSnapshot?.currentScene ??
    local.currentScene;

  const invitedGuests = mergeStringList(
    local.invitedGuests,
    remoteSnapshot?.invitedGuests,
  ).slice(-3);

  const totalGameMinutes = Math.max(
    finiteNumber(local.totalGameMinutes ?? local.inGameMinutes),
    finiteNumber(
      remoteSnapshot?.totalGameMinutes ??
        remoteSnapshot?.inGameMinutes,
    ),
  );

  const gardenPlants = mergeGardenPlants(
    local.garden?.plants,
    winnerGarden?.plants,
  );

  return {
    ...base,
    onboarded: local.onboarded || remoteSnapshot?.onboarded === true,
    riverside: mergeRiverside(base.riverside, remoteWins ? local.riverside : remoteSnapshot?.riverside),
    playerName: remoteSnapshot?.playerName ?? preferred?.playerName ?? local.playerName,
    playerEmail: preferred?.playerEmail || remoteSnapshot?.playerEmail || local.playerEmail || "",
    marketingOptIn: preferred?.marketingOptIn ?? remoteSnapshot?.marketingOptIn ?? local.marketingOptIn ?? true,
    avatarId: remoteSnapshot?.avatarId ?? preferred?.avatarId ?? local.avatarId,
    recoveryCodeModalSeen:
      local.recoveryCodeModalSeen === true ||
      remoteSnapshot?.recoveryCodeModalSeen === true,
    currentLevel,
    completedLevels,
    objectiveProgress: mergeObjectiveProgress(
      local.objectiveProgress,
      remoteSnapshot?.objectiveProgress,
    ),
    currentScene,
    inGameMinutes:
      remoteWins
        ? remoteSnapshot?.inGameMinutes ?? base.inGameMinutes
        : base.inGameMinutes,
    totalGameMinutes,
    audio: winnerAudio
      ? { ...local.audio, ...winnerAudio }
      : local.audio,
    ownedUpgrades,
    equippedUpgrades: mergeEquippedUpgrades(
      local.equippedUpgrades,
      remoteSnapshot?.equippedUpgrades,
      preferred?.equippedUpgrades,
    ),
    earningsHistory: mergeEarningsHistory(
      local.earningsHistory,
      remoteSnapshot?.earningsHistory,
    ),
    goldBoost:
      remoteWins
        ? remoteSnapshot?.goldBoost ?? local.goldBoost
        : local.goldBoost,
    invitedGuests,
    grocer: winnerGrocer,
    garden: {
      clockOffsetMs: winnerGarden?.clockOffsetMs ?? local.garden.clockOffsetMs,
      plants: gardenPlants,
    },
    syncUpdatedAt: Math.max(
      finiteNumber(local.syncUpdatedAt),
      finiteNumber(remoteSnapshot?.syncUpdatedAt),
      finiteNumber(meta.syncUpdatedAt),
    ),
  };
}

export async function restoreSaveFromCloud(
  rawCode: string,
): Promise<
  | { ok: true; row: RestoredRow; normalizedCode: string }
  | { ok: false; error: string }
> {
  const normalizedCode = normalizeRecoveryCode(rawCode);
  if (normalizedCode.length < 8) {
    return { ok: false, error: "Please enter a valid recovery code." };
  }
  const codeHash = await hashRecoveryCode(normalizedCode);
  const result = await callRpc<RestoredRow[]>("restore_player_save", {
    p_code_hash: codeHash,
  });
  if (!result.ok) return result;
  const row = Array.isArray(result.data) ? result.data[0] : null;
  if (!row) {
    return { ok: false, error: "No café found for that recovery code." };
  }
  return { ok: true, row, normalizedCode };
}

export async function recordCloudGoldEarning(
  recoveryCode: string,
  amount: number,
  source = "cafe_order",
) {
  if (amount <= 0 || !isSupabaseConfigured()) return;
  const codeHash = await hashRecoveryCode(recoveryCode);
  await callRpc<void>("record_gold_earning", {
    p_code_hash: codeHash,
    p_amount: Math.round(amount),
    p_source: source,
  });
}

export type CloudLeaderboardRow = {
  player_id: string;
  display_name: string;
  avatar_id: string;
  current_level: number;
  gold_earned: number;
};

const EXPLICIT_DISPLAY_PATTERNS = [
  /nsfw/i,
  /explicit/i,
  /pornhub?/i,
  /xvideos/i,
  /asshole/i,
  /sex/i,
  /sexy/i,
  /nude/i,
  /naked/i,
  /adult/i,
  /erotic/i,
  /fetish/i,
  /horny/i,
  /fuck/i,
  /fucking/i,
  /shit/i,
  /bastard/i,
  /whore/i,
  /slut/i,
  /dick/i,
  /cock/i,
  /xxx/i,
  /lewd/i,
  /(?:^|[a-z])(?:sex|porn|nude|adult|fuck|shit|whore|slut|dick|cock)(?:$|[a-z])/i,
];

const MALICIOUS_DISPLAY_PATTERNS = [
  /https?:\/\//i,
  /(?:www\.)/i,
  /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i,
  /(?:discord|telegram|t\.me|whatsapp|x\.com|twitter|snapchat)\b/i,
  /<\/?(?:script|img|a|iframe|svg|style|link|meta)[^>]*>/i,
  /javascript:/i,
  /[\u0000-\u001F\u007F]/,
  /(?:admin|moderator|staff|support|owner|cheat|hack|bot|fake)[\s:._-]*(?:bot|fake|hack|cheat|admin|mod|support)/i,
  /(?:\b(?:c0m|xn\w+|punish|boost|gift|free|click|win|cashout|claim|promo)\b.*(?:link|join|code|gift|bonus|coin|cash)|\b(?:giveaway|raffle|airdrop|drop|vip|boost)\b)/i,
  /(.)\1{4,}/,
];

export function validateDisplayName(
  rawName: string,
): { valid: true; sanitized: string } | { valid: false; error: string } {
  const sanitized = rawName.trim().replace(/\s+/g, " ");

  if (!sanitized) {
    return { valid: false, error: "Please choose a display name." };
  }

  if (sanitized.length < 2 || sanitized.length > 32) {
    return {
      valid: false,
      error: "Display names must be 2 to 32 characters long.",
    };
  }

  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(sanitized)) {
    return {
      valid: false,
      error:
        "Use letters, numbers, spaces, dots, underscores, or hyphens only.",
    };
  }

  const normalized = sanitized.toLowerCase();
  if (EXPLICIT_DISPLAY_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return {
      valid: false,
      error: "Please keep display names clean and friendly.",
    };
  }

  if (MALICIOUS_DISPLAY_PATTERNS.some((pattern) => pattern.test(sanitized))) {
    return {
      valid: false,
      error:
        "Display names can’t include links, spammy patterns, or suspicious impersonation tags.",
    };
  }

  return { valid: true, sanitized };
}

export type NameStyle = "random" | "generic" | "personalised";

export interface DemoPlayerProfile {
  handle: string;
  style: NameStyle;
  /** 0.0 - 1.0 weight reflecting realistic player naming habits */
  weight: number;
}

/**
 * Real-world player naming behavior in cozy/social games:
 * - ~45% random/whimsical cozy mashups
 * - ~35% generic/everyday/short handles
 * - ~20% personalised/expressive tags (initials, numbers, cozy roles, moods)
 */
export const DEMO_PLAYER_PROFILES: DemoPlayerProfile[] = [
  // Random / whimsical cozy mashups
  { handle: "MochiMint", style: "random", weight: 1.0 },
  { handle: "LotusLoop", style: "random", weight: 0.9 },
  { handle: "TeaSprout", style: "random", weight: 1.0 },
  { handle: "MatchaFox", style: "random", weight: 0.95 },
  { handle: "CloverNook", style: "random", weight: 0.85 },
  { handle: "PinePuff", style: "random", weight: 0.8 },
  { handle: "PearlBrew", style: "random", weight: 0.9 },
  { handle: "SakuraNest", style: "random", weight: 0.85 },
  { handle: "KettleGlow", style: "random", weight: 0.75 },
  { handle: "MapleMoss", style: "random", weight: 0.85 },
  { handle: "JadeTap", style: "random", weight: 0.7 },
  { handle: "OatDune", style: "random", weight: 0.8 },
  { handle: "HoneyFable", style: "random", weight: 0.85 },
  { handle: "SaffronLane", style: "random", weight: 0.75 },
  { handle: "WhiskBloom", style: "random", weight: 0.9 },
  { handle: "BobaVale", style: "random", weight: 0.85 },
  { handle: "SesameStitch", style: "random", weight: 0.7 },
  { handle: "NoriNest", style: "random", weight: 0.8 },
  { handle: "MossBowl", style: "random", weight: 0.75 },
  { handle: "CedarSip", style: "random", weight: 0.8 },
  { handle: "HibiscusBrew", style: "random", weight: 0.7 },
  { handle: "CloudChai", style: "random", weight: 0.85 },
  { handle: "VelvetKettle", style: "random", weight: 0.7 },
  { handle: "DawnBowl", style: "random", weight: 0.75 },
  { handle: "FernSwitch", style: "random", weight: 0.7 },
  { handle: "LanternTea", style: "random", weight: 0.8 },
  { handle: "ToffeeNori", style: "random", weight: 0.75 },
  { handle: "ApricotBatch", style: "random", weight: 0.7 },
  { handle: "MintVale", style: "random", weight: 0.8 },
  { handle: "BambooBean", style: "random", weight: 0.75 },
  { handle: "RoseKettle", style: "random", weight: 0.75 },
  { handle: "PeachWhisk", style: "random", weight: 0.8 },
  { handle: "CocoaMoss", style: "random", weight: 0.75 },
  { handle: "MallowCup", style: "random", weight: 0.7 },
  { handle: "PistachioWisp", style: "random", weight: 0.7 },
  { handle: "DewBun", style: "random", weight: 0.8 },
  { handle: "NoonBlossom", style: "random", weight: 0.7 },
  { handle: "GoldenBloom", style: "random", weight: 0.75 },
  { handle: "MellowMomo", style: "random", weight: 0.8 },
  { handle: "TideBowl", style: "random", weight: 0.7 },

  // Generic / everyday / short handles players often pick quickly
  { handle: "BunBun", style: "generic", weight: 1.0 },
  { handle: "Tobi", style: "generic", weight: 0.9 },
  { handle: "Kaya", style: "generic", weight: 0.9 },
  { handle: "Nia", style: "generic", weight: 0.85 },
  { handle: "Leo", style: "generic", weight: 0.9 },
  { handle: "Zoe", style: "generic", weight: 0.85 },
  { handle: "Sammy", style: "generic", weight: 0.8 },
  { handle: "Mina", style: "generic", weight: 0.85 },
  { handle: "Ari", style: "generic", weight: 0.8 },
  { handle: "Jules", style: "generic", weight: 0.75 },
  { handle: "Rohan", style: "generic", weight: 0.75 },
  { handle: "Maya", style: "generic", weight: 0.85 },

  // Personalised / expressive / slightly customized tags
  { handle: "sleepy.matcha", style: "personalised", weight: 0.9 },
  { handle: "chilled_k", style: "personalised", weight: 0.8 },
  { handle: "garden.of.m", style: "personalised", weight: 0.75 },
  { handle: "iced_oat_04", style: "personalised", weight: 0.85 },
  { handle: "just_sipping", style: "personalised", weight: 0.8 },
  { handle: "quiet_whisk", style: "personalised", weight: 0.75 },
  { handle: "p_creates", style: "personalised", weight: 0.7 },
  { handle: "late_shift_tea", style: "personalised", weight: 0.8 },
];

export const DEMO_PLAYER_NAMES = DEMO_PLAYER_PROFILES.map((p) => p.handle);

/**
 * Demo-only fallback presence. Production counts are fetched from Supabase.
 */
export function getLiveOnlineCount(nowMs: number = Date.now()): number {
  // Demo-only presence is intentionally tiny. Real presence must come from Supabase.
  return Math.floor(nowMs / 60000) % 2 === 0 ? 1 : 2;
}

/**
 * Creates a believable roster that scales to the active player count while keeping the
 * player names stable across a session. We duplicate a handful of handles with a suffix
 * so the leaderboard can feel busy without looking spammy.
 */
export function getActiveDemoPlayers(nowMs: number = Date.now()): string[] {
  const count = Math.max(getLiveOnlineCount(nowMs), 10);
  const bucket = Math.floor(nowMs / 120000);

  const expanded: Array<{ handle: string; score: number }> =
    DEMO_PLAYER_PROFILES.flatMap((profile, idx) => {
      const repeats = Math.max(3, Math.round(profile.weight * 10));
      return Array.from({ length: repeats }, (_, repeatIndex) => {
        const hash =
          Math.sin(bucket * 9301 + idx * 49297 + repeatIndex * 6731 + 233280) *
          10000;
        const frac = hash - Math.floor(hash);
        return {
          handle:
            repeatIndex === 0
              ? profile.handle
              : `${profile.handle}${repeatIndex + 1}`,
          score: frac * profile.weight,
        };
      });
    });

  expanded.sort((a, b) => b.score - a.score);
  return expanded.slice(0, count).map((item) => item.handle);
}

export const MIN_LEADERBOARD_GOLD = 50;

export function generateDemoLeaderboard(
  windowHours: 24 | 168,
  seed = Date.now(),
): CloudLeaderboardRow[] {
  const activePlayers = getActiveDemoPlayers(seed).slice(0, 10);

  return activePlayers
    .map((displayName, index) => {
      const place = index + 1;
      const rankRatio = place / activePlayers.length;
      const level = Math.max(
        1,
        Math.min(
          9,
          Math.round(
            1 + (1 - rankRatio) * 6 + Math.sin((index + seed) * 0.5) * 0.8,
          ),
        ),
      );
      const goldEarned = Math.max(
        MIN_LEADERBOARD_GOLD,
        Math.round(
          140 +
            (1 - rankRatio) * 4200 +
            Math.sin((index + seed) * 0.9) * 180 +
            (windowHours === 168 ? 210 : 0),
        ),
      );

      return {
        player_id: `demo-${index + 1}`,
        display_name: displayName,
        avatar_id: `avatar-${(index % 12) + 1}`,
        current_level: level,
        gold_earned: goldEarned,
      };
    })
    .sort((a, b) => b.gold_earned - a.gold_earned);
}

function sanitizeLeaderboardRow(
  row: CloudLeaderboardRow,
): CloudLeaderboardRow | null {
  const goldEarned = Number(row.gold_earned) || 0;
  if (goldEarned < MIN_LEADERBOARD_GOLD) return null;

  const validated = validateDisplayName(row.display_name);
  if (!validated.valid) return null;

  return {
    ...row,
    gold_earned: goldEarned,
    display_name: validated.sanitized,
    player_id: row.player_id || `${validated.sanitized}-${row.avatar_id}`,
  };
}

export function mergeLeaderboardRows(
  realRows: CloudLeaderboardRow[] = [],
  windowHours: 24 | 168,
  seed = Date.now(),
): CloudLeaderboardRow[] {
  const demoRows = generateDemoLeaderboard(windowHours, seed);
  const merged = [...realRows, ...demoRows]
    .map(sanitizeLeaderboardRow)
    .filter((row): row is CloudLeaderboardRow => row !== null);

  const unique = new Map<string, CloudLeaderboardRow>();
  for (const row of merged) {
    const key = row.player_id || `${row.display_name}-${row.avatar_id}`;
    if (!unique.has(key)) {
      unique.set(key, row);
    }
  }

  return [...unique.values()].sort(
    (a, b) => Number(b.gold_earned) - Number(a.gold_earned),
  );
}

export async function fetchCloudLeaderboard(windowHours: 24 | 168) {
  if (!isSupabaseConfigured()) {
    return { ok: true, data: generateDemoLeaderboard(windowHours) };
  }

  const result = await callRpc<CloudLeaderboardRow[]>("get_leaderboard", {
    p_window_hours: windowHours,
  });

  if (!result.ok) {
    return { ok: true, data: mergeLeaderboardRows([], windowHours) };
  }

  const realRows = Array.isArray(result.data) ? result.data : [];
  if (realRows.length === 0) {
    return { ok: true, data: mergeLeaderboardRows([], windowHours) };
  }

  return { ok: true, data: mergeLeaderboardRows(realRows, windowHours) };
}

export async function fetchCloudOnlineCount(): Promise<
  | { ok: true; count: number }
  | { ok: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Cloud sync is not configured yet." };
  }

  const result = await callRpc<number | Array<{ online_count: number }>>("get_online_count", {});
  if (!result.ok) return result;

  const rawCount = Array.isArray(result.data)
    ? result.data[0]?.online_count
    : result.data;
  const count = Number.isFinite(Number(rawCount)) ? Math.max(0, Math.floor(Number(rawCount))) : 0;
  return { ok: true, count };
}

export async function fetchCloudOnlinePlayerIds(): Promise<
  | { ok: true; playerIds: Set<string> }
  | { ok: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Cloud sync is not configured yet." };
  }

  const result = await callRpc<Array<{ player_id: string }> | string[]>(
    "get_online_player_ids",
    {},
  );
  if (!result.ok) return result;

  const playerIds = Array.isArray(result.data)
    ? result.data.map((row) => typeof row === "string" ? row : row.player_id).filter(Boolean)
    : [];
  return { ok: true, playerIds: new Set(playerIds) };
}
