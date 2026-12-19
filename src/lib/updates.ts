/**
 * Which of my reports changed status since I last opened them.
 * Pure UI state (kept on this device), so the tab bar can show an unread dot
 * and cards can show "updated". Filled by the citizen realtime notifier,
 * cleared when the report is opened.
 */
import { create } from 'zustand'

const KEY = 'civiclens.unreadUpdates'

function load(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, true>
  } catch {
    return {}
  }
}

interface UpdatesState {
  unread: Record<string, true>
  mark: (complaintId: string) => void
  clear: (complaintId: string) => void
  clearAll: () => void
}

export const useUpdates = create<UpdatesState>((set, get) => ({
  unread: load(),
  mark: (id) => {
    const unread = { ...get().unread, [id]: true as const }
    localStorage.setItem(KEY, JSON.stringify(unread))
    set({ unread })
  },
  clear: (id) => {
    if (!get().unread[id]) return
    const unread = { ...get().unread }
    delete unread[id]
    localStorage.setItem(KEY, JSON.stringify(unread))
    set({ unread })
  },
  clearAll: () => {
    localStorage.removeItem(KEY)
    set({ unread: {} })
  },
}))

export const useHasUnread = () => useUpdates((s) => Object.keys(s.unread).length > 0)
