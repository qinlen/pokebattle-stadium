import { useEffect, useRef, useState } from 'react'
import { subscribeAnnouncer } from '../utils/announcer'

export function LiveAnnouncer() {
  const [text, setText] = useState('')
  const queue = useRef<string[]>([])
  const timer = useRef<number | null>(null)

  useEffect(() => {
    const schedule = () => {
      if (timer.current !== null || queue.current.length === 0) return
      timer.current = window.setTimeout(() => {
        timer.current = null
        const joined = queue.current.join(' · ')
        queue.current = []
        const clipped = joined.length > 420 ? joined.slice(0, 417) + '...' : joined
        setText(prev => prev === clipped ? clipped + '\u00A0' : clipped)
      }, 350)
    }
    const unsubscribe = subscribeAnnouncer(message => {
      queue.current.push(message)
      schedule()
    })
    schedule()
    return () => {
      unsubscribe()
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
    }
  }, [])

  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true" data-live-announcer>
      {text}
    </div>
  )
}
