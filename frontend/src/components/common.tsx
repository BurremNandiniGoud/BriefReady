import { useEffect, useRef, type ReactNode } from 'react'
import { create } from 'zustand'
import { X } from 'lucide-react'
const useToast = create(() => ({ message: '' }))
let timer: ReturnType<typeof setTimeout>
export function notify(message: string) {
  clearTimeout(timer)
  useToast.setState({ message })
  timer = setTimeout(() => useToast.setState({ message: '' }), 3500)
}
export function Toast() {
  const { message } = useToast()
  return <div role="status">{message && <div className="toast">{message}</div>}</div>
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Copied to clipboard')
  } catch {
    notify('Could not copy. Allow clipboard access or select the text in Preview.')
  }
}
export async function paste() {
  try {
    return await navigator.clipboard.readText()
  } catch {
    notify('Clipboard unavailable. Paste directly into the field.')
    return null
  }
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="row justify-between mb-4">
        <h2>{title}</h2>
        <button className="quiet" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
