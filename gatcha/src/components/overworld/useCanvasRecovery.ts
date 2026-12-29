import { useLayoutEffect, useReducer, useRef, type RefObject } from 'react'

// Boyut değişmeden de çizim yüzeyi silinebilir. Alt canvas değişse bile olayı kapsayıcıda yakala.
export function useCanvasRecovery(host: RefObject<HTMLElement>) {
  const [revision, redraw] = useReducer((value: number) => value + 1, 0)
  const wasHidden = useRef(typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false)

  useLayoutEffect(() => {
    const node = host.current
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        wasHidden.current = true
      } else if (document.visibilityState === 'visible' && wasHidden.current) {
        wasHidden.current = false
        redraw()
      }
    }
    const onPageShow = () => {
      redraw()
    }
    node?.addEventListener('contextrestored', redraw, true)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      node?.removeEventListener('contextrestored', redraw, true)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [host])
  return revision
}
