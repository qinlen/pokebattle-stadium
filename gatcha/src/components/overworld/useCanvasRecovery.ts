import { useLayoutEffect, useReducer, type RefObject } from 'react'

// Boyut değişmeden de çizim yüzeyi silinebilir. Alt canvas değişse bile olayı kapsayıcıda yakala.
export function useCanvasRecovery(host: RefObject<HTMLElement>) {
  const [revision, redraw] = useReducer((value: number) => value + 1, 0)
  useLayoutEffect(() => {
    const node = host.current
    node?.addEventListener('contextrestored', redraw, true)
    return () => node?.removeEventListener('contextrestored', redraw, true)
  }, [host])
  return revision
}
