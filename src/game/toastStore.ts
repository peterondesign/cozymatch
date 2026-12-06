import { create } from 'zustand'

export type ToastTone = 'info' | 'warning' | 'error' | 'success'

export type GameToast = {
  id: number
  title: string
  detail?: string
  tone: ToastTone
  duration: number
}

type ToastStore = {
  toasts: GameToast[]
  push: (toast: Omit<GameToast, 'id' | 'duration'> & { duration?: number }) => number
  dismiss: (id: number) => void
  clear: () => void
}

let nextToastId = 1

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = nextToastId++
    set(state => ({
      toasts: [...state.toasts, {
        id,
        title: toast.title,
        detail: toast.detail,
        tone: toast.tone,
        duration: toast.duration ?? 3200,
      }].slice(-4),
    }))
    if (typeof window !== 'undefined') {
      window.setTimeout(() => get().dismiss(id), toast.duration ?? 3200)
    }
    return id
  },
  dismiss: id => set(state => ({ toasts: state.toasts.filter(toast => toast.id !== id) })),
  clear: () => set({ toasts: [] }),
}))

