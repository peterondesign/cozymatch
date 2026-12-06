/** Exposes internals on `window` in development only, for automated playthroughs */
export function exposeDev(name: string, value: unknown) {
  if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as Record<string, unknown>)[name] = value
}
