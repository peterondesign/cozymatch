import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { StatusBar, Style } from '@capacitor/status-bar'

export function isIosNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
}

export async function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const map = {
    light: ImpactStyle.Light,
    medium: ImpactStyle.Medium,
    heavy: ImpactStyle.Heavy,
  } as const
  try {
    await Haptics.impact({ style: map[style] })
  } catch {
    // Ignore on unsupported devices
  }
}

export async function hapticNotification(type: 'success' | 'warning' | 'error' = 'success'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const map = {
    success: NotificationType.Success,
    warning: NotificationType.Warning,
    error: NotificationType.Error,
  } as const
  try {
    await Haptics.notification({ type: map[type] })
  } catch {
    // Ignore on unsupported devices
  }
}

export function initIosLifecycle(): () => void {
  if (!isIosNative()) return () => {}

  void StatusBar.setStyle({ style: Style.Light }).catch(() => {})
  void StatusBar.hide().catch(() => {})

  const listenerPromise = App.addListener('appStateChange', ({ isActive }) => {
    window.dispatchEvent(new CustomEvent('cozy-app-visibility', { detail: { active: isActive } }))
  })

  return () => {
    void listenerPromise.then(handle => handle.remove())
  }
}

export type IapResult = { ok: true } | { ok: false; message: string }

/**
 * StoreKit IAP hook for iOS App Store builds.
 * Connects to a registered native StoreKit / RevenueCat bridge on `window.__cozyStoreKit`
 * when present in the iOS shell.
 */
export async function purchasePremiumIos(productId = 'cozy_matcha_premium'): Promise<IapResult> {
  if (!isIosNative()) return { ok: false, message: 'StoreKit is only available on iOS.' }
  const bridge = (window as unknown as {
    __cozyStoreKit?: { purchase?: (id: string) => Promise<IapResult> }
  }).__cozyStoreKit
  if (!bridge?.purchase) {
    return { ok: false, message: 'In-App Purchase is not configured in this Xcode build yet.' }
  }
  return bridge.purchase(productId)
}

export async function restorePurchasesIos(): Promise<IapResult> {
  if (!isIosNative()) return { ok: false, message: 'Restore Purchases is only available on iOS.' }
  const bridge = (window as unknown as {
    __cozyStoreKit?: { restore?: () => Promise<IapResult> }
  }).__cozyStoreKit
  if (!bridge?.restore) {
    return { ok: false, message: 'Restore Purchases is not configured in this Xcode build yet.' }
  }
  return bridge.restore()
}

/**
 * Game Center hook for iOS native builds.
 */
export async function submitGameCenterScore(leaderboardId: string, score: number): Promise<void> {
  if (!isIosNative()) return
  const gc = (window as unknown as {
    __cozyGameCenter?: { submitScore?: (id: string, value: number) => Promise<void> }
  }).__cozyGameCenter
  if (gc?.submitScore) {
    await gc.submitScore(leaderboardId, Math.round(score))
  }
}
