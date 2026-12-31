import { useLayoutEffect, type RefObject } from 'react'

// Route through the clear outer margin, even when the selected quotation wraps.
export function useAnnotation(root: RefObject<HTMLDivElement | null>, selection: number, run: number) {
  useLayoutEffect(() => {
    const box = root.current
    const source = box?.querySelector<HTMLElement>('.source-active')
    const target = box?.querySelector<HTMLElement>('.result-active')
    const path = box?.querySelector<SVGPathElement>('.thread path')
    if (!box || !source || !target || !path || !window.ResizeObserver) return
    const range = document.createRange()
    range.selectNodeContents(source)
    let frame = 0
    function draw() {
      frame = 0
      const a = Array.from(range.getClientRects()).at(-1)
      if (!a || !box?.isConnected) return
      const b = target!.getBoundingClientRect()
      const rect = box.getBoundingClientRect()
      const left = a.right - rect.left + 9
      const top = a.top - rect.top + a.height / 2
      const right = rect.width - 24
      const end = b.right - rect.left + 3
      const bottom = b.top - rect.top + b.height / 2
      const radius = Math.max(0, Math.min(14, right - left, right - end))
      path!.setAttribute('d', [
        'M', left, top, 'H', right - radius, 'Q', right, top, right, top + radius,
        'V', bottom - radius, 'Q', right, bottom, right - radius, bottom, 'H', end
      ].join(' '))
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw) }
    const observer = new ResizeObserver(schedule)
    for (const el of [box, target, source.parentElement!]) observer.observe(el)
    document.fonts?.addEventListener('loadingdone',schedule)
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',schedule)
    draw()
    return () => {
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone',schedule)
      window.removeEventListener('scroll',schedule)
      window.removeEventListener('resize',schedule)
      cancelAnimationFrame(frame)
    }
  }, [root, selection, run])
}
