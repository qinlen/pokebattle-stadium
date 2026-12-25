type Listener = (message: string) => void

const listeners = new Set<Listener>()

export function announce(message: string) {
  const text = message.replace(/\s+/g, ' ').trim()
  if (!text) return
  for (const listener of listeners) listener(text)
}

export function subscribeAnnouncer(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
