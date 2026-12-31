import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { create } from 'zustand'
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
const icons = { success: CheckCircle2, error: AlertCircle, info: Info, warning: TriangleAlert }
type Tone = keyof typeof icons
const useToast = create(() => ({ message: '', tone: 'info' as Tone }))
let timer: ReturnType<typeof setTimeout>
export function notify(message: string, tone: Tone = 'success') {
  clearTimeout(timer)
  useToast.setState({ message, tone })
  timer = setTimeout(() => useToast.setState({ message: '' }), 3500)
}
export function Toast() {
  const { message, tone } = useToast()
  const Icon = icons[tone]
  return (
    <div role="status">
      {message && (
        <div className={'toast ' + tone}>
          <Icon />
          <span>{message}</span>
          <button
            className="quiet"
            aria-label="Dismiss notification"
            onClick={() => useToast.setState({ message: '' })}
          >
            <X />
          </button>
        </div>
      )}
    </div>
  )
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Copied to clipboard')
  } catch {
    notify('Could not copy. Allow clipboard access or select the text in Preview.', 'error')
  }
}
export async function paste() {
  try {
    return await navigator.clipboard.readText()
  } catch {
    notify('Clipboard unavailable. Paste directly into the field.', 'warning')
    return null
  }
}
export function Modal({
  title,
  close,
  children,
  className,
}: {
  title: string
  close: () => void
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const leaving = useRef(false)
  function dismiss() {
    const panel = ref.current
    if (!panel?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      close()
      return
    }
    if (leaving.current) return
    leaving.current = true
    const end = className === 'drawer' ? 'translateX(100%)' : 'translateY(6px)'
    const exit = panel.animate([{ opacity: 1 }, { opacity: 0, transform: end }], {
      duration: 160,
      easing: 'ease-in',
      fill: 'forwards',
    })
    exit.onfinish = () => {
      if (panel.isConnected) close()
    }
  }
  useLayoutEffect(() => {
    const d = ref.current!
    const trigger = document.activeElement
    d.showModal()
    return () => {
      d.close()
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return
        const r = e.currentTarget.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          dismiss()
      }}
    >
      <div className="row modal-heading mb-4">
        <h2>{title}</h2>
        <button className="quiet" aria-label="Close" onClick={dismiss}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
