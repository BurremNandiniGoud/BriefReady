import { useLayoutEffect, type RefObject } from 'react'

// The SVG's right edge is the clear margin shared by the sheets and the note.
export function useAnnotation(
  root: RefObject<HTMLDivElement | null>,
  selection: number,
  run: number,
) {
  useLayoutEffect(() => {
    const box = root.current
    const source = box?.querySelector<HTMLElement>('.source-active')
    const target = box?.querySelector<HTMLElement>('.result-active')
    const thread = box?.querySelector<SVGSVGElement>('.thread')
    const path = thread?.querySelector('path')
    if (!box || !source || !target || !thread || !path) return
    const range = document.createRange()
    range.selectNodeContents(source)
    let frame = 0
    const draw = () => {
      frame = 0
      const rect = thread.getBoundingClientRect()
      if (!rect.width) return // The mobile note is in the normal flow.
      const quote = Array.from(range.getClientRects()).at(-1)
      if (!quote) return
      const row = target.getBoundingClientRect()
      const left = quote.right - rect.left + 11
      const top = quote.top - rect.top + quote.height / 2
      const right = rect.width
      const end = row.right - rect.left
      const bottom = row.top - rect.top + row.height / 2
      const radius = Math.max(0, Math.min(12, right - left, right - end))
      path.setAttribute(
        'd',
        [
          `M ${left} ${top} H ${right - radius}`,
          `Q ${right} ${top} ${right} ${top + radius}`,
          `V ${bottom - radius}`,
          `Q ${right} ${bottom} ${right - radius} ${bottom} H ${end}`,
        ].join(' '),
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const observer = window.ResizeObserver && new ResizeObserver(schedule)
    for (const el of [thread, target, source.parentElement!]) observer?.observe(el)
    document.fonts?.addEventListener('loadingdone', schedule)
    window.addEventListener('resize', schedule)
    draw()
    return () => {
      observer?.disconnect()
      document.fonts?.removeEventListener('loadingdone', schedule)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [root, selection, run])
}
