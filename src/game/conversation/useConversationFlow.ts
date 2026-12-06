import { useEffect } from 'react'
import { lineDuration, useConversationStore } from './conversationStore'

/**
 * Paces the conversation: each line stays up long enough to read, then the floor passes on. Holds
 * still while the pause menu is open.
 */
export function useConversationFlow(paused = false) {
  const phase = useConversationStore(s => s.phase)
  const beat = useConversationStore(s => s.beat)
  const dialogue = useConversationStore(s => s.dialogue)
  const playerLine = useConversationStore(s => s.playerLine)

  useEffect(() => {
    if (paused || phase !== 'talking') return
    let timer = 0
    if (beat === 'player' && playerLine) {
      timer = window.setTimeout(() => useConversationStore.getState().revealReply(), lineDuration(playerLine) * 1000)
    } else if (beat === 'npc' && dialogue) {
      const finished = !!dialogue.result
      timer = window.setTimeout(() => {
        const store = useConversationStore.getState()
        if (finished) store.conclude()
        else store.readyForChoice()
      }, (lineDuration(dialogue.npc.text) + (finished ? 0.6 : 0.1)) * 1000)
    }
    return () => window.clearTimeout(timer)
  }, [paused, phase, beat, dialogue, playerLine])
}
