import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useMenuLayer } from '../hooks/useMenuLayer'

export function ConfirmAction({ title, action, children, cancel, confirm }: {
  title: string, action: string, children: ReactNode, cancel: () => void, confirm: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useMenuLayer(true, cancel, '[data-confirm-action]')
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} data-confirm-action aria-label={title}
      className="m-auto w-[min(92vw,380px)] max-h-[90dvh] rounded-2xl bg-[var(--paper)] text-[var(--ink)] backdrop:bg-black/60"
      onCancel={cancel} onClick={e => {
        e.stopPropagation()
        if (e.target === e.currentTarget) cancel()
      }}>
      <div className="p-5 space-y-3 text-center text-sm">
        <h2 className="font-black text-lg">{title}</h2>
        {children}
        <div className="grid grid-cols-2 gap-2 font-bold">
          <button type="button" data-back className="rounded-xl min-h-11 border" onClick={cancel}>Vazgeç</button>
          <button type="button" data-confirm className="rounded-xl min-h-11 bg-rose-700 text-white" onClick={confirm}>{action}</button>
        </div>
      </div>
    </dialog>
  )
}
