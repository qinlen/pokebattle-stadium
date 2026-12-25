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

// Programlı geri adımı tamamlanmadan açılan yeni diyaloğu kapatma.
let returning = false
function back() {
  if (returning) {
    returning = false
    if (!menuIsOpen()) window.removeEventListener('popstate', back)
  } else layers[layers.length - 1]?.()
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
    const currentPanel = () => {
      if (layers[layers.length - 1] !== dismiss) return
      const panels = Array.from(document.querySelectorAll<HTMLElement>(selector))
        .filter(el => el.getClientRects().length)
        .sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0))
      return panels[panels.length - 1]
    }
    const focusables = (panel: HTMLElement) => Array.from(panel.querySelectorAll<HTMLElement>(
      'button, a[href], input, select, textarea, summary, [tabindex]'
    )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
    const wrapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
      const panel = currentPanel()
      if (!panel) return
      const items = focusables(panel)
      const first = items[0], last = items[items.length - 1]
      if (!items.includes(document.activeElement as HTMLElement) || document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault()
        const next = event.shiftKey ? last : first
        next?.focus()
      }
    }
    window.addEventListener('keydown', wrapFocus, true)
    const focusPanel = () => {
      const panel = currentPanel()
      if (!panel) return false
      if (panel.contains(document.activeElement)) return true
      const items = focusables(panel)
      const target = items.find(el => el.hasAttribute('data-back')) ?? items[0]
      target?.focus({ preventScroll: true })
      return true
    }
    // Geç yüklenen pencere DOM'a eklendiğinde ilk odağı ver.
    const observer = new MutationObserver(() => {
      if (focusPanel()) observer.disconnect()
    })
    const frame = requestAnimationFrame(() => {
      if (!focusPanel()) observer.observe(document.body, { childList: true, subtree: true })
    })
    return () => {
      window.removeEventListener('keydown', wrapFocus, true)
      observer.disconnect()
      cancelAnimationFrame(frame)
      const top = layers[layers.length - 1] === dismiss
      layers.splice(layers.indexOf(dismiss), 1)
      if (top && trigger?.isConnected) trigger.focus({ preventScroll: true })
      if (!layers.length) {
        window.removeEventListener('keydown', onKey, true)
        if (!returning) window.removeEventListener('popstate', back)
        queueMicrotask(() => {
          if (menuIsOpen() || returning) return
          try {
            if (!history.state?.pokeMenu) return
            returning = true
            window.addEventListener('popstate', back)
            history.back()
          } catch (error) {
            returning = false
            window.removeEventListener('popstate', back)
            if (!(error instanceof DOMException)) throw error
          }
        })
      }
    }
  }, [open, selector])
}
