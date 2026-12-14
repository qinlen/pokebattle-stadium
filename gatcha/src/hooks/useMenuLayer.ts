import { useLayoutEffect, useRef } from 'react'

const layers: Array<() => void> = []
export const menuIsOpen = () => layers.length > 0

// Aynı ekrandaki pencereler tarayıcı geçmişinde tek bir geri adımını paylaşır.
function rememberMenu() {
  if (!menuIsOpen()) return
  try {
    if (!history.state?.pokeMenu) history.pushState({ pokeMenu: true }, '')
  } catch (error) {
    // Tarayıcı geçmiş değişikliklerini kısıtlasa da menü ve Escape çalışmalı.
    if (!(error instanceof DOMException)) throw error
  }
}

function back() {
  layers[layers.length - 1]?.()
  window.setTimeout(rememberMenu, 0)
}

function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !menuIsOpen()) return
  event.stopImmediatePropagation()
  event.preventDefault()
  if (!event.repeat) layers[layers.length - 1]?.()
}

export function useMenuLayer(open: boolean, close: () => void, selector = '[role="dialog"]') {
  const handler = useRef(close)
  useLayoutEffect(() => { handler.current = close })
  useLayoutEffect(() => {
    if (!open) return
    const trigger = document.activeElement as HTMLElement | null
    const dismiss = () => handler.current()
    layers.push(dismiss)
    if (layers.length === 1) {
      window.addEventListener('keydown', onKey, true)
      window.addEventListener('popstate', back)
      rememberMenu()
    }
    const frame = requestAnimationFrame(() => {
      if (layers[layers.length - 1] !== dismiss) return
      const panels = Array.from(document.querySelectorAll<HTMLElement>(selector))
        .filter(el => el.getClientRects().length)
        .sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0))
      const panel = panels[panels.length - 1]
      if (!panel || panel.contains(document.activeElement)) return
      const target = panel.querySelector<HTMLElement>('[data-back]') ??
        panel.querySelector<HTMLElement>('button:not(:disabled),input,select')
      target?.focus({ preventScroll: true })
    })
    return () => {
      cancelAnimationFrame(frame)
      const top = layers[layers.length - 1] === dismiss
      layers.splice(layers.indexOf(dismiss), 1)
      if (top && trigger?.isConnected) trigger.focus({ preventScroll: true })
      if (!layers.length) {
        window.removeEventListener('keydown', onKey, true)
        window.removeEventListener('popstate', back)
        queueMicrotask(() => {
          if (menuIsOpen()) return
          try {
            if (history.state?.pokeMenu) history.back()
          } catch (error) {
            if (!(error instanceof DOMException)) throw error
          }
        })
      }
    }
  }, [open, selector])
}
