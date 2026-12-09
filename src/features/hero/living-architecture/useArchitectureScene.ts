import { useEffect } from 'react'
import type { RefObject } from 'react'
import type { ArchitecturePlayback } from './playArchitecture'

const navigationClearance = 90
const preloadDistance = 120

export function useArchitectureScene(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const track = ref.current
    if (!track || typeof IntersectionObserver !== 'function') return

    const stage = track.querySelector<HTMLElement>('[data-architecture-stage]')
    const canvas = track.querySelector<HTMLCanvasElement>('[data-architecture-canvas]')
    if (!stage || !canvas) return
    const elements = { track, stage, canvas }
    const header = document.querySelector('header')

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!reduced) return
    let nearby = false
    let disposed = false
    let failed = false
    let loading = false
    let navigationScroll: number | undefined
    let playback: ArchitecturePlayback | undefined

    function isAfterScene(hash: string) {
      const target = document.getElementById(hash.slice(1))
      return Boolean(target && !elements.track.contains(target) &&
        (elements.track.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING))
    }

    function onFragmentLink(event: MouseEvent) {
      if (reduced.matches || playback || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null
      if (link && isAfterScene(link.hash) && elements.stage.getBoundingClientRect().bottom > navigationClearance) {
        navigationScroll = window.scrollY
      }
    }

    function onScroll() {
      if (navigationScroll === undefined) return
      const position = window.scrollY
      if (position < navigationScroll - 1) {
        navigationScroll = undefined
        void prepare()
      } else {
        navigationScroll = Math.max(navigationScroll, position)
      }
    }

    function fallback() {
      failed = true
      playback?.dispose(true)
      playback = undefined
      elements.track.dataset.renderer = 'fallback'
    }

    async function prepare() {
      if (!nearby || disposed || reduced.matches || loading || failed || playback || navigationScroll !== undefined) return
      loading = true
      try {
        const { playArchitecture } = await import('./playArchitecture')
        const view = elements.stage.getBoundingClientRect()
        const headerBottom = Math.max(navigationClearance, header?.getBoundingClientRect().bottom ?? 0)
        // Keep the downstream layout stable while a fragment link crosses the scene.
        if (!disposed && !reduced.matches && nearby && navigationScroll === undefined &&
          view.bottom > headerBottom && view.top < innerHeight + preloadDistance) {
          playback = playArchitecture(elements.track, elements.stage, elements.canvas, fallback)
          if (!playback) fallback()
        }
      } catch {
        if (!disposed) fallback()
      } finally {
        loading = false
      }
    }

    function onPreferenceChange() {
      if (reduced.matches) {
        navigationScroll = undefined
        playback?.dispose(true)
        playback = undefined
      } else {
        void prepare()
      }
    }

    let proximity: IntersectionObserver | undefined
    try {
      proximity = new IntersectionObserver(([entry]) => {
        const next = Boolean(entry?.isIntersecting)
        if (!next && (nearby || (entry && entry.boundingClientRect.bottom <= navigationClearance))) navigationScroll = undefined
        nearby = next
        playback?.setNearby(next)
        void prepare()
      }, { rootMargin: `-${navigationClearance}px 0px ${preloadDistance}px` })
      proximity.observe(stage)
    } catch {
      proximity?.disconnect()
      return
    }
    reduced.addEventListener('change', onPreferenceChange)
    document.addEventListener('click', onFragmentLink)
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      disposed = true
      proximity.disconnect()
      reduced.removeEventListener('change', onPreferenceChange)
      document.removeEventListener('click', onFragmentLink)
      window.removeEventListener('scroll', onScroll)
      playback?.dispose()
    }
  }, [ref])
}
