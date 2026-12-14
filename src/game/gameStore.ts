import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  CAFE_UPGRADES,
  LEVELS,
  generateRecoveryCode,
  getLevelDef,
  isProDecor,
  type GameEventType,
  type SceneId,
  type UpgradeCategory,
} from './gameData'
import { initialPantry, initialStock, useGrocerStore } from '../store'
import { useGardenStore, type GardenProgress } from '../garden/gardenStore'
import { INITIAL_GAME_MINUTES, setTotalGameMinutes } from './gameClock'
import { applyGoldMultiplier, goldMultiplierAt, createGoldBoost, type ConversationOutcomeKind, type GoldBoost } from './goldBoost'
import { grocerCatalog } from '../grocerCatalog'
import { CLEAN_AFTER, DELIVERY_FEE, MARKET_STOCK, marketDay, marketOpen, marketPrice, migrateJourney, newRiverside, pickDeliveryStop, type Riverside } from './riverside'
import type { Recipe } from '../cafe/recipes'
import {
  mergeSaveSnapshots,
  recordCloudGoldEarning,
  syncSaveToCloud,
} from './supabaseSync'

export type MenuScreen =
  | 'main'
  | 'levels'
  | 'inventory'
  | 'upgrades'
  | 'leaderboard'
  | 'settings'
  | 'account'
  | 'premium'

export type AudioSettings = {
  music: number
  sfx: number
  ambient: number
}

export type EquippedUpgrades = {
  size: string
  /** Every decoration on show. They stack, so a café can be as richly decorated as the player likes. */
  decor: string[]
  /** @deprecated last decoration equipped per category; `decor` is the source of truth. */
  exterior: string | null
  /** @deprecated last decoration equipped per category; `decor` is the source of truth. */
  interior: string | null
  /** @deprecated kept for save compatibility while older snapshots migrate. */
  seating: string | null
  /** @deprecated kept for save compatibility while older snapshots migrate. */
  lighting: string | null
  /** @deprecated kept for save compatibility while older snapshots migrate. */
  greenery: string | null
}

export type GoldEarningEntry = {
  amount: number
  source: string
  at: number
}

export type CloudSaveSnapshot = {
  riverside?: Riverside
  onboarded: boolean
  playerName: string
  playerEmail?: string
  marketingOptIn?: boolean
  avatarId: string
  recoveryCodeModalSeen?: boolean
  currentLevel: number
  completedLevels: number[]
  objectiveProgress: Record<string, number>
  syncUpdatedAt?: number
  currentScene: SceneId
  inGameMinutes: number
  totalGameMinutes?: number
  audio: AudioSettings
  ownedUpgrades: string[]
  equippedUpgrades: EquippedUpgrades
  earningsHistory: GoldEarningEntry[]
  goldBoost?: GoldBoost | null
  invitedGuests?: string[]
  grocer: {
    coins: number
    pantry: Record<string, number>
  }
  garden: {
    clockOffsetMs: number
    plants: GardenProgress
  }
}

export function objectiveKey(level: number, objectiveId: string): string {
  return `L${level}_${objectiveId}`
}

type GameStore = {
  riverside: Riverside
  isPro: boolean
  markHarvest: (ingredient: string) => void
  cleanCounter: () => void
  serveDrink: (recipe: Recipe, scores: number[], excellent: boolean, missedCut?: boolean) => void
  buyMarketItem: (id: string) => string
  checkoutMarketBasket: (basket: Record<string, number>) => { ok: boolean; purchased: number; totalCost: number; message: string }
  acceptDelivery: (recipe: string) => void
  cancelDelivery: () => void
  deliver: () => number
  onboarded: boolean
  playerName: string
  playerEmail: string
  marketingOptIn: boolean
  avatarId: string
  recoveryCode: string
  recoveryCodeModalSeen: boolean
  /** True only when Level 1 was freshly completed and the player hasn't dismissed the popup yet */
  recoveryCodeModalPending: boolean
  currentLevel: number
  completedLevels: number[]
  objectiveProgress: Record<string, number>
  currentScene: SceneId
  inGameMinutes: number
  totalGameMinutes: number
  audio: AudioSettings
  ownedUpgrades: string[]
  equippedUpgrades: EquippedUpgrades
  earningsHistory: GoldEarningEntry[]
  lastSyncedAt: number | null
  /** The active conversation gold multiplier; wall-clock based, so it keeps counting across scenes */
  goldBoost: GoldBoost | null
  /** Park visitors who were won over and are on their way to the café (character profile ids) */
  invitedGuests: string[]

  // Non-persisted UI runtime state
  menuOpen: boolean
  activeMenuScreen: MenuScreen
  levelUpToast: { level: number; rewardGold: number } | null
  syncState: 'idle' | 'syncing' | 'synced' | 'error'
  syncError: string | null

  // Actions
  completeOnboarding: (name: string, avatarId: string, recoveryCode?: string) => void
  markRecoveryCodeModalSeen: () => void
  updateProfile: (patch: { playerName?: string; avatarId?: string; playerEmail?: string; marketingOptIn?: boolean }) => void
  setAudio: (patch: Partial<AudioSettings>) => void
  setCurrentScene: (scene: SceneId) => void
  tickClock: (minutesDelta?: number) => void
  openMenu: (screen?: MenuScreen) => void
  closeMenu: () => void
  toggleMenu: () => void
  setActiveMenuScreen: (screen: MenuScreen) => void
  clearLevelUpToast: () => void

  recordEvent: (eventType: GameEventType, amount?: number) => void
  recordGoldEarned: (amount: number, source?: string) => void
  applyConversationOutcome: (result: { outcome: ConversationOutcomeKind; goodRead: boolean; headsToCafe: boolean }, profileId: string) => void
  clearExpiredGoldBoost: (now?: number) => void
  takeInvitedGuest: () => string | null
  buyUpgrade: (upgradeId: string) => { ok: boolean; message: string }
  equipUpgrade: (upgradeId: string) => void
  markSynced: (timestamp?: number) => void
  setSyncStatus: (state: 'idle' | 'syncing' | 'synced' | 'error', error?: string | null) => void
  exportSnapshot: (initial?: boolean) => CloudSaveSnapshot
  applyRestoredSnapshot: (recoveryCode: string, snapshot: Partial<CloudSaveSnapshot>, meta?: { displayName?: string; avatarId?: string; currentLevel?: number; currentScene?: SceneId; goldBalance?: number }) => void
  resetAllGameData: () => void
}

const DEFAULT_AUDIO: AudioSettings = { music: 70, sfx: 85, ambient: 60 }
const DEFAULT_EQUIPPED: EquippedUpgrades = {
  size: 'size_small',
  decor: [],
  exterior: null,
  interior: null,
  seating: null,
  lighting: null,
  greenery: null,
}

/** Older saves kept one decoration per category; carry those over into the stackable list. */
export function normalizeEquipped(raw: Partial<EquippedUpgrades> | null | undefined, owned: string[]): EquippedUpgrades {
  const merged = { ...DEFAULT_EQUIPPED, ...(raw ?? {}) }
  const legacy = [merged.exterior, merged.interior, merged.seating, merged.lighting, merged.greenery]
  const decor = Array.isArray(raw?.decor) ? raw.decor : legacy.filter((id): id is string => !!id)
  return {
    ...merged,
    decor: [...new Set(decor)].filter(id => isProDecor(id) || (owned.includes(id) && CAFE_UPGRADES.some(u => u.id === id && u.category !== 'size'))),
  }

}

// Save the selection even while entitlement is loading. Older gold purchases remain usable.
export function useVisibleUpgrades() {
  const selected = useGameStore(s => s.equippedUpgrades)
  const owned = useGameStore(s => s.ownedUpgrades)
  const pro = useGameStore(s => s.isPro)
  return useMemo(() => pro ? selected : {
    ...selected, decor: selected.decor.filter(id => owned.includes(id)),
  }, [pro, selected, owned])
}

/** Returning saves that already cleared Level 1 should never retroactively trigger the recovery code popup. */
export function resolvePersistedRecoveryModalState(saved: {
  completedLevels?: number[]
  currentLevel?: number
  recoveryCodeModalSeen?: boolean
  recoveryCodeModalPending?: boolean
}): { recoveryCodeModalSeen: boolean; recoveryCodeModalPending: boolean } {
  const alreadyPassedLevel1 = Boolean(
    saved.completedLevels?.includes(1) || (saved.currentLevel ?? 1) > 1,
  )
  const pending = saved.recoveryCodeModalSeen === true ? false : saved.recoveryCodeModalPending === true
  const seen = saved.recoveryCodeModalSeen === true || (alreadyPassedLevel1 && !pending)
  return { recoveryCodeModalSeen: seen, recoveryCodeModalPending: pending }
}

const MAX_EARNINGS_HISTORY = 300

export function getEarnedInWindow(history: GoldEarningEntry[], windowMs: number, now = Date.now()): number {
  const cutoff = now - windowMs
  let sum = 0
  for (const entry of history) {
    if (entry.at >= cutoff) sum += entry.amount
  }
  return sum
}

export function getLevelCompletion(level: number, progress: Record<string, number>) {
  const def = getLevelDef(level)
  const items = def.objectives.map(obj => {
    const key = objectiveKey(level, obj.id)
    const current = Math.min(obj.target, progress[key] ?? 0)
    return {
      ...obj,
      current,
      completed: current >= obj.target,
    }
  })
  const completedCount = items.filter(i => i.completed).length
  return {
    def,
    items,
    completedCount,
    totalCount: items.length,
    allCompleted: completedCount === items.length,
  }
}

export function applySyncResponse(code: string, sent: CloudSaveSnapshot, response: CloudSaveSnapshot) {
  const state = useGameStore.getState()
  if (state.recoveryCode !== code) return false
  const current = state.exportSnapshot()
  // A running clock alone doesn't invalidate an autosave; a newer action does.
  const { totalGameMinutes, inGameMinutes } = current
  if (JSON.stringify(current) !== JSON.stringify({ ...sent, totalGameMinutes, inGameMinutes })) {
    if (state.syncState === 'syncing') state.setSyncStatus('idle')
    return false
  }
  state.applyRestoredSnapshot(code, (response.totalGameMinutes ?? 0) < (totalGameMinutes ?? 0)
    ? { ...response, totalGameMinutes, inGameMinutes } : response)
  return true
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get, store) => ({
      riverside: newRiverside(),
      isPro: false,
      markHarvest: harvest => set(s => ({ riverside: { ...s.riverside, harvest } })),
      cleanCounter: () => {
        const w = get().riverside
        if (w.served - w.cleaned < CLEAN_AFTER) return
        set({ riverside: { ...w, cleaned: w.served } })
        get().recordEvent('clean_counter')
      },
      serveDrink: (recipe, scores, excellent, missedCut = false) => {
        const { riverside: w, currentLevel, isPro, recordEvent } = get()
        if (w.served - w.cleaned >= CLEAN_AFTER) return
        const fresh = !!w.harvest && recipe.steps.some(step => step.ingredientId === w.harvest)
        const ticket = w.ticket
        set({ riverside: {
          ...w, served: w.served + 1, harvest: fresh ? null : w.harvest,
          ticket: isPro && ticket?.stage === 'accepted' && ticket.recipe === recipe.id
            ? { ...ticket, stage: 'packed' } : ticket,
        } })
        const credit = (event: GameEventType) => {
          if (get().currentLevel === currentLevel) recordEvent(event)
        }
        if (fresh) credit('garden_drink')
        if (recipe.steps.some(s => s.fruit)) {
          credit('fruit_drink')
          if (!missedCut && recipe.steps.every((s, i) => !s.fruit || scores[i] >= 65)) credit('clean_cut')
          if (excellent) credit('excellent_fruit')
        }
        credit('serve_customer')
      },
      buyMarketItem: id => {
        const { isPro, riverside: w, totalGameMinutes, inGameMinutes } = get()
        const item = grocerCatalog.find(i => i.id === id)
        if (!isPro) return 'Farmer’s Market shopping requires PRO.'
        if (!marketOpen(inGameMinutes)) return 'The market opens at 8 AM.'
        if (!item) return 'Item unavailable.'
        const day = marketDay(totalGameMinutes)
        const sold = day === w.day ? w.sold : {}
        const count = sold[id] ?? 0
        if (count >= MARKET_STOCK) return 'Sold out until tomorrow.'
        const price = marketPrice(item.price)
        const result = useGrocerStore.getState().addToPantry(id, 1, price)
        if (!result.ok) return result.message
        set({ riverside: { ...w, day, sold: { ...sold, [id]: count + 1 } } })
        get().recordEvent('purchase_items')
        return `${item.name} added to your pantry for ${price} gold.`
      },
      checkoutMarketBasket: basket => {
        const entries = Object.entries(basket).filter(([, qty]) => qty > 0)
        if (!entries.length) return { ok: false, purchased: 0, totalCost: 0, message: 'Add items to your basket first.' }
        const { isPro, riverside: w, totalGameMinutes, inGameMinutes } = get()
        if (!isPro) return { ok: false, purchased: 0, totalCost: 0, message: 'Farmer’s Market shopping requires PRO.' }
        if (!marketOpen(inGameMinutes)) return { ok: false, purchased: 0, totalCost: 0, message: 'The market opens at 8 AM.' }
        const day = marketDay(totalGameMinutes)
        const sold = { ...(day === w.day ? w.sold : {}) }
        const grocer = useGrocerStore.getState()
        let totalCost = 0
        let totalQty = 0
        for (const [id, qty] of entries) {
          const item = grocerCatalog.find(i => i.id === id)
          if (!item) return { ok: false, purchased: 0, totalCost: 0, message: 'Item unavailable.' }
          const left = MARKET_STOCK - (sold[id] ?? 0)
          if (qty > left) return { ok: false, purchased: 0, totalCost: 0, message: `Only ${left} ${item.name} left today.` }
          const currentStock = grocer.pantry[id] ?? 0
          if (currentStock + qty > 100) return { ok: false, purchased: 0, totalCost: 0, message: `${item.name} pantry limit reached (100 max).` }
          totalCost += marketPrice(item.price) * qty
          totalQty += qty
        }
        if (grocer.coins < totalCost) {
          return { ok: false, purchased: 0, totalCost: 0, message: `Need ${totalCost} gold (you have ${grocer.coins}).` }
        }
        for (const [id, qty] of entries) {
          const item = grocerCatalog.find(i => i.id === id)!
          const cost = marketPrice(item.price) * qty
          const res = useGrocerStore.getState().addToPantry(id, qty, cost)
          if (!res.ok) return { ok: false, purchased: 0, totalCost: 0, message: res.message }
          sold[id] = (sold[id] ?? 0) + qty
        }
        set({ riverside: { ...w, day, sold } })
        get().recordEvent('purchase_items')
        return {
          ok: true,
          purchased: totalQty,
          totalCost,
          message: `Checked out ${totalQty} item${totalQty === 1 ? '' : 's'} for ${totalCost} gold!`,
        }
      },
      acceptDelivery: recipe => {
        const { isPro, riverside: w } = get()
        if (!isPro || w.ticket?.stage === 'accepted' || w.ticket?.stage === 'packed') return
        const number = (w.ticket?.number ?? 0) + 1
        const stop = pickDeliveryStop(number)
        set({ riverside: { ...w, ticket: { number, recipe, stage: 'accepted', dest: stop.dest, customer: stop.customer } } })
      },
      cancelDelivery: () => {
        const w = get().riverside
        if (w.ticket?.stage === 'packed' || w.ticket?.stage === 'accepted') {
          set({ riverside: { ...w, ticket: { ...w.ticket, stage: 'cancelled' } } })
        }
      },
      deliver: () => {
        const { isPro, riverside: w, goldBoost } = get()
        if (!isPro || w.ticket?.stage !== 'packed') return 0
        const { total } = applyGoldMultiplier(DELIVERY_FEE, goldMultiplierAt(goldBoost))
        set({ riverside: { ...w, ticket: { ...w.ticket, stage: 'paid' } } })
        useGrocerStore.getState().addCoins(total)
        get().recordGoldEarned(total, 'bike_delivery')
        return total
      },
      onboarded: false,
      playerName: 'Little Whisk',
      playerEmail: '',
      marketingOptIn: true,
      avatarId: 'avatar-1',
      recoveryCode: generateRecoveryCode(),
      recoveryCodeModalSeen: false,
      recoveryCodeModalPending: false,
      currentLevel: 1,
      completedLevels: [],
      objectiveProgress: {},
      currentScene: 'park',
      inGameMinutes: INITIAL_GAME_MINUTES, // 10:30 AM
      totalGameMinutes: INITIAL_GAME_MINUTES,
      audio: { ...DEFAULT_AUDIO },
      ownedUpgrades: ['size_small'],
      equippedUpgrades: { ...DEFAULT_EQUIPPED, decor: [] },
      earningsHistory: [],
      lastSyncedAt: null,
      goldBoost: null,
      invitedGuests: [],

      menuOpen: false,
      activeMenuScreen: 'main',
      levelUpToast: null,
      syncState: 'idle',
      syncError: null,

      completeOnboarding: (name, avatarId, recoveryCode) => {
        const cleanName = name.trim().slice(0, 32) || 'Little Whisk'
        set(state => ({
          onboarded: true,
          playerName: cleanName,
          avatarId: avatarId || state.avatarId,
          recoveryCode: recoveryCode || state.recoveryCode || generateRecoveryCode(),
        }))
      },

      markRecoveryCodeModalSeen: () => set({ recoveryCodeModalSeen: true, recoveryCodeModalPending: false }),

      updateProfile: (patch) =>
        set(state => ({
          playerName: patch.playerName !== undefined ? (patch.playerName.trim().slice(0, 32) || state.playerName) : state.playerName,
          avatarId: patch.avatarId ?? state.avatarId,
          playerEmail: patch.playerEmail !== undefined ? patch.playerEmail.trim().toLowerCase().slice(0, 160) : state.playerEmail,
          marketingOptIn: patch.marketingOptIn ?? state.marketingOptIn,
        })),

      setAudio: (patch) =>
        set(state => ({
          audio: {
            music: Math.max(0, Math.min(100, Math.round(patch.music ?? state.audio.music))),
            sfx: Math.max(0, Math.min(100, Math.round(patch.sfx ?? state.audio.sfx))),
            ambient: Math.max(0, Math.min(100, Math.round(patch.ambient ?? state.audio.ambient))),
          },
        })),

      setCurrentScene: (scene) => set({ currentScene: scene }),

      tickClock: (minutesDelta = 1) =>
        set(state => {
          const nextTotal = (state.totalGameMinutes ?? state.inGameMinutes) + minutesDelta
          setTotalGameMinutes(nextTotal)
          return {
            inGameMinutes: ((nextTotal % 1440) + 1440) % 1440,
            totalGameMinutes: nextTotal,
          }
        }),

      openMenu: (screen = 'main') => set({ menuOpen: true, activeMenuScreen: screen }),
      closeMenu: () => set({ menuOpen: false }),
      toggleMenu: () =>
        set(state => ({
          menuOpen: !state.menuOpen,
          activeMenuScreen: !state.menuOpen ? 'main' : state.activeMenuScreen,
        })),
      setActiveMenuScreen: (screen) => set({ activeMenuScreen: screen }),
      clearLevelUpToast: () => set({ levelUpToast: null }),

      recordEvent: (eventType, amount = 1) => {
        if (amount <= 0) return
        const state = get()
        const def = getLevelDef(state.currentLevel)
        const nextProgress = { ...state.objectiveProgress }
        let changed = false

        for (const obj of def.objectives) {
          if (obj.eventType !== eventType) continue
          const key = objectiveKey(state.currentLevel, obj.id)
          const prev = nextProgress[key] ?? 0
          const updated = Math.min(obj.target, prev + amount)
          if (updated !== prev) {
            nextProgress[key] = updated
            changed = true
          }
        }

        if (!changed) return

        const status = getLevelCompletion(state.currentLevel, nextProgress)
        if (status.allCompleted && !state.completedLevels.includes(state.currentLevel)) {
          const nextCompleted = [...state.completedLevels, state.currentLevel].sort((a, b) => a - b)
          const nextLevel = Math.min(LEVELS.length, state.currentLevel + 1)
          const reward = def.rewardGold

          useGrocerStore.getState().addCoins(reward)
          const entry: GoldEarningEntry = { amount: reward, source: `level_${state.currentLevel}_reward`, at: Date.now() }

          set({
            objectiveProgress: nextProgress,
            completedLevels: nextCompleted,
            currentLevel: nextLevel,
            earningsHistory: [...state.earningsHistory, entry].slice(-MAX_EARNINGS_HISTORY),
            levelUpToast: { level: state.currentLevel, rewardGold: reward },
            recoveryCodeModalPending:
              state.currentLevel === 1 && !state.recoveryCodeModalSeen
                ? true
                : state.recoveryCodeModalPending,
          })
          const code = get().recoveryCode
          void (async () => {
            if (!get().lastSyncedAt) {
              const synced = await syncSaveToCloud(code, get().exportSnapshot())
              if (synced.ok && get().recoveryCode === code) get().markSynced()
            }
            await recordCloudGoldEarning(code, reward, entry.source)
          })().catch(() => {})
          return
        }

        set({ objectiveProgress: nextProgress })
      },

      recordGoldEarned: (amount, source = 'cafe_order') => {
        const clean = Math.round(amount)
        if (clean <= 0) return
        const entry: GoldEarningEntry = { amount: clean, source, at: Date.now() }
        set(state => ({
          earningsHistory: [...state.earningsHistory, entry].slice(-MAX_EARNINGS_HISTORY),
        }))
        // Ensure the player row exists in cloud before recording to the shared gold ledger
        const code = get().recoveryCode
        void (async () => {
          if (!get().lastSyncedAt) {
            const synced = await syncSaveToCloud(code, get().exportSnapshot())
            if (synced.ok && get().recoveryCode === code) get().markSynced()
          }
          await recordCloudGoldEarning(code, clean, source)
        })().catch(() => {})
        get().recordEvent('earn_gold', clean)
      },


      applyConversationOutcome: (result, profileId) => {
        get().recordEvent('converse', 1)
        if (result.goodRead) get().recordEvent('good_conversation', 1)
        // A new outcome replaces the running one; a neutral chat leaves any running boost alone
        const boost = createGoldBoost(result.outcome)
        if (boost) set({ goldBoost: boost })
        if (result.headsToCafe) set(state => ({ invitedGuests: [...state.invitedGuests, profileId].slice(-3) }))
      },

      clearExpiredGoldBoost: (now = Date.now()) => {
        const boost = get().goldBoost
        if (boost && boost.expiresAt <= now) set({ goldBoost: null })
      },

      takeInvitedGuest: () => {
        const [next, ...rest] = get().invitedGuests
        if (!next) return null
        set({ invitedGuests: rest })
        return next
      },

      buyUpgrade: (upgradeId) => {
        const upgrade = CAFE_UPGRADES.find(u => u.id === upgradeId)
        if (!upgrade) return { ok: false, message: 'Upgrade not found.' }
        const state = get()
        if (state.ownedUpgrades.includes(upgradeId)) {
          get().equipUpgrade(upgradeId)
          return { ok: true, message: `${upgrade.name} equipped!` }
        }
        if (isProDecor(upgradeId)) {
          if (!state.isPro) return { ok: false, message: 'This decoration is included with PRO.' }
          get().equipUpgrade(upgradeId)
          return { ok: true, message: `${upgrade.name} equipped!` }
        }
        const grocer = useGrocerStore.getState()
        if (grocer.coins < upgrade.price) {
          return { ok: false, message: `You need ${upgrade.price - grocer.coins} more gold.` }
        }
        // Deduct gold without altering gold earned history
        grocer.addCoins(-upgrade.price)
        const nextOwned = [...state.ownedUpgrades, upgradeId]
        const nextEquipped = upgrade.category === 'size'
          ? { ...state.equippedUpgrades, size: upgradeId }
          : {
              ...state.equippedUpgrades,
              decor: [...state.equippedUpgrades.decor, upgradeId],
              [upgrade.category]: upgradeId,
            }
        set({ ownedUpgrades: nextOwned, equippedUpgrades: nextEquipped })
        get().recordEvent('buy_upgrade', 1)
        return { ok: true, message: `${upgrade.name} purchased and equipped!` }
      },

      equipUpgrade: (upgradeId) => {
        const upgrade = CAFE_UPGRADES.find(u => u.id === upgradeId)
        if (!upgrade) return
        const state = get()
        if (!state.ownedUpgrades.includes(upgradeId) && !(state.isPro && isProDecor(upgradeId))) return
        const category: UpgradeCategory = upgrade.category
        if (category === 'size') {
          set({ equippedUpgrades: { ...state.equippedUpgrades, size: upgradeId } })
          return
        }
        // Decorations toggle on and off independently
        const showing = state.equippedUpgrades.decor.includes(upgradeId)
        const decor = showing
          ? state.equippedUpgrades.decor.filter(id => id !== upgradeId)
          : [...state.equippedUpgrades.decor, upgradeId]
        const currentVal = state.equippedUpgrades[category]
        set({
          equippedUpgrades: {
            ...state.equippedUpgrades,
            decor,
            [category]: showing ? (currentVal === upgradeId ? null : currentVal) : upgradeId,
          },
        })
      },

      markSynced: (timestamp = Date.now()) => set({ lastSyncedAt: timestamp, syncState: 'synced', syncError: null }),
      setSyncStatus: (syncState, syncError = null) => set({ syncState, syncError }),

      exportSnapshot: (initial = false) => {
        const g = initial ? store.getInitialState() : get()
        const grocer = initial ? useGrocerStore.getInitialState() : useGrocerStore.getState()
        const garden = initial ? useGardenStore.getInitialState() : useGardenStore.getState()
        return {
          onboarded: g.onboarded,
          riverside: g.riverside,
          playerName: g.playerName,
          playerEmail: g.playerEmail,
          marketingOptIn: g.marketingOptIn,
          avatarId: g.avatarId,
          recoveryCodeModalSeen: g.recoveryCodeModalSeen,
          currentLevel: g.currentLevel,
          completedLevels: g.completedLevels,
          objectiveProgress: g.objectiveProgress,
          syncUpdatedAt: g.lastSyncedAt ?? 0,
          currentScene: g.currentScene,
          inGameMinutes: g.inGameMinutes,
          totalGameMinutes: g.totalGameMinutes,
          audio: g.audio,
          ownedUpgrades: g.ownedUpgrades,
          equippedUpgrades: g.equippedUpgrades,
          earningsHistory: g.earningsHistory.slice(-200),
          goldBoost: g.goldBoost,
          invitedGuests: g.invitedGuests,
          grocer: {
            coins: grocer.coins,
            pantry: grocer.pantry,
          },
          garden: {
            clockOffsetMs: garden.clockOffsetMs,
            plants: garden.plants,
          },
        }
      },

      applyRestoredSnapshot: (recoveryCode, snapshot, meta) => {
        const switching = recoveryCode !== get().recoveryCode
        const baseLocal = get().exportSnapshot(switching)
        const local = switching
          ? {
              ...baseLocal,
              totalGameMinutes: snapshot.totalGameMinutes ?? snapshot.inGameMinutes ?? 0,
              garden: {
                clockOffsetMs: snapshot.garden?.clockOffsetMs ?? baseLocal.garden.clockOffsetMs,
                plants: snapshot.garden?.plants ?? baseLocal.garden.plants,
              },
            }
          : baseLocal
        const remoteSnapshot: Partial<CloudSaveSnapshot> = {
          ...snapshot,
          playerName: meta?.displayName ?? snapshot.playerName ?? local.playerName,
          avatarId: meta?.avatarId ?? snapshot.avatarId ?? local.avatarId,
          currentLevel: meta?.currentLevel ?? snapshot.currentLevel ?? local.currentLevel,
          currentScene: meta?.currentScene ?? snapshot.currentScene ?? local.currentScene,
          grocer:
            snapshot.grocer || meta?.goldBalance !== undefined
              ? {
                  ...(snapshot.grocer ?? local.grocer),
                  coins: meta?.goldBalance !== undefined
                    ? meta.goldBalance
                    : snapshot.grocer?.coins ?? local.grocer.coins,
                }
              : undefined,
        }
        const merged = mergeSaveSnapshots(local, remoteSnapshot, {
          displayName: meta?.displayName,
          avatarId: meta?.avatarId,
          currentLevel: meta?.currentLevel,
          currentScene: meta?.currentScene,
          goldBalance: meta?.goldBalance,
          preferRemote: true,
        })

        if (typeof merged.grocer?.coins === 'number' || merged.grocer?.pantry) {
          useGrocerStore.setState(prev => ({
            coins: typeof merged.grocer.coins === 'number' ? merged.grocer.coins : prev.coins,
            pantry: merged.grocer.pantry ?? prev.pantry,
            ...(switching || meta ? { cart: [], stock: initialStock() } : {}),
          }))
        }
        if (merged.garden?.plants) {
          useGardenStore.setState(merged.garden)
        }
        set(state => {
          const alreadyPassedLevel1 = merged.completedLevels.includes(1) || merged.currentLevel > 1
          const pending = !switching && !merged.recoveryCodeModalSeen && state.recoveryCodeModalPending
          const seen = merged.recoveryCodeModalSeen === true || (alreadyPassedLevel1 && !pending) || (!switching && state.recoveryCodeModalSeen)
          return {
            onboarded: true,
            recoveryCode,
            recoveryCodeModalSeen: seen,
            recoveryCodeModalPending: pending,
            playerName: merged.playerName || local.playerName,
            playerEmail: merged.playerEmail ?? local.playerEmail,
            marketingOptIn: merged.marketingOptIn ?? local.marketingOptIn,
            avatarId: merged.avatarId || local.avatarId,
            levelUpToast: switching ? null : state.levelUpToast,
            ...migrateJourney(merged.currentLevel, merged.completedLevels, merged.objectiveProgress),
            riverside: merged.riverside ?? newRiverside(),
            isPro: state.recoveryCode === recoveryCode && state.isPro,
            completedLevels: merged.completedLevels,
            currentScene: merged.currentScene,
            inGameMinutes: merged.inGameMinutes,
            totalGameMinutes: (() => {
              const restoredTotal = merged.totalGameMinutes ?? INITIAL_GAME_MINUTES
              setTotalGameMinutes(restoredTotal)
              return restoredTotal
            })(),
            audio: merged.audio ? { ...DEFAULT_AUDIO, ...merged.audio } : state.audio,
            ownedUpgrades: merged.ownedUpgrades?.length ? merged.ownedUpgrades : ['size_small'],
            equippedUpgrades: normalizeEquipped(merged.equippedUpgrades, merged.ownedUpgrades),
            earningsHistory: merged.earningsHistory,
            goldBoost: merged.goldBoost,
            invitedGuests: merged.invitedGuests,
            lastSyncedAt: Date.now(),
            syncState: 'synced',
            syncError: null,
          }
        })
      },

      resetAllGameData: () => {
        useGrocerStore.setState({ coins: 500, cart: [], pantry: initialPantry() })
        useGrocerStore.getState().restockShelves()
        setTotalGameMinutes(INITIAL_GAME_MINUTES)
        useGardenStore.getState().reset()
        set({
          onboarded: false,
          riverside: newRiverside(),
          isPro: false,
          playerName: 'Little Whisk',
          playerEmail: '',
          marketingOptIn: true,
          avatarId: 'avatar-1',
          recoveryCode: generateRecoveryCode(),
          recoveryCodeModalSeen: false,
          recoveryCodeModalPending: false,
          currentLevel: 1,
          completedLevels: [],
          objectiveProgress: {},
          currentScene: 'park',
          inGameMinutes: INITIAL_GAME_MINUTES,
          totalGameMinutes: INITIAL_GAME_MINUTES,
          audio: { ...DEFAULT_AUDIO },
          ownedUpgrades: ['size_small'],
          equippedUpgrades: { ...DEFAULT_EQUIPPED, decor: [] },
          earningsHistory: [],
          lastSyncedAt: null,
          goldBoost: null,
          invitedGuests: [],
          menuOpen: false,
          activeMenuScreen: 'main',
          levelUpToast: null,
          syncState: 'idle',
          syncError: null,
        })
      },
    }),
    {
      name: 'cozymatch-game',
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<GameStore>
        const owned = saved.ownedUpgrades ?? current.ownedUpgrades
        const total = saved.totalGameMinutes ?? saved.inGameMinutes ?? current.totalGameMinutes
        setTotalGameMinutes(total)
        const recoveryModal = resolvePersistedRecoveryModalState(saved)
        return {
          ...current,
          ...saved,
          ...migrateJourney(saved.currentLevel ?? 1, saved.completedLevels ?? [], saved.objectiveProgress ?? {}),
          isPro: false,
          ...recoveryModal,
          totalGameMinutes: total,
          equippedUpgrades: normalizeEquipped(saved.equippedUpgrades, owned),
        }
      },
      partialize: ({
        riverside,
        onboarded,
        playerName,
        playerEmail,
        marketingOptIn,
        avatarId,
        recoveryCode,
        recoveryCodeModalSeen,
        recoveryCodeModalPending,
        currentLevel,
        completedLevels,
        objectiveProgress,
        currentScene,
        inGameMinutes,
        totalGameMinutes,
        audio,
        ownedUpgrades,
        equippedUpgrades,
        earningsHistory,
        lastSyncedAt,
        goldBoost,
        invitedGuests,
      }) => ({
        riverside,
        onboarded,
        playerName,
        playerEmail,
        marketingOptIn,
        avatarId,
        recoveryCode,
        recoveryCodeModalSeen,
        recoveryCodeModalPending,
        currentLevel,
        completedLevels,
        objectiveProgress,
        currentScene,
        inGameMinutes,
        totalGameMinutes,
        audio,
        ownedUpgrades,
        equippedUpgrades,
        earningsHistory,
        lastSyncedAt,
        goldBoost,
        invitedGuests,
      }),
    },
  ),
)
