import { Capacitor, registerPlugin } from '@capacitor/core'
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

export const proStore = registerPlugin<{
  product(): Promise<{ price: string }>
  ownership(): Promise<{ owned: boolean }>
  purchase(): Promise<{ owned: boolean }>
  restore(): Promise<{ owned: boolean }>
}>('CozyPro')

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
