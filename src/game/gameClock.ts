/**
 * Shared in-game clock anchor so systems like the garden can run on in-game time without creating
 * a circular import between `gameStore` and `gardenStore`.
 */

export const INITIAL_GAME_MINUTES = 10 * 60 + 30 // 10:30 AM on Day 1
export const GAME_EPOCH_MS = new Date(2026, 0, 1, 0, 0, 0, 0).getTime()

let totalMinutes = INITIAL_GAME_MINUTES

export function getTotalGameMinutes(): number {
  return totalMinutes
}

export function setTotalGameMinutes(minutes: number): void {
  if (Number.isFinite(minutes) && minutes >= 0) {
    totalMinutes = minutes
  }
}

/** Current in-game wall-clock timestamp in milliseconds (10:30 AM Day 1 -> Jan 1 2026 10:30 local). */
export function getInGameNowMs(): number {
  return GAME_EPOCH_MS + Math.round(totalMinutes * 60_000)
}

/** Formats an in-game timestamp in milliseconds to match the HUD's 12-hour clock (e.g. "12:30 PM"). */
export function formatInGameTimestamp(ms: number): string {
  const totalMins = Math.floor((ms - GAME_EPOCH_MS) / 60_000)
  const wrapped = ((totalMins % 1440) + 1440) % 1440
  const hours24 = Math.floor(wrapped / 60)
  const mins = wrapped % 60
  const period = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12
  return `${hours12}:${mins.toString().padStart(2, '0')} ${period}`
}
