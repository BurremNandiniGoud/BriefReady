import {
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardPaste,
  LockKeyhole,
  MessageSquareText,
  ShoppingBag,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { samples, type Sample } from '../fixtures'
import { useWorkspace } from '../store/workspace'
import { notify, paste } from './common'

export function SampleOptions({ choose }: { choose: (s: Sample) => void }) {
  return (
    <div className="samples">
      {samples.map((s, i) => {
        const Icon = [Utensils, ShoppingBag, BriefcaseBusiness][i]
        return (
          <button key={s.title} onClick={() => choose(s)}>
            <span className="sample-icon">
              <Icon size={20} />
            </span>
            {s.title}
            <ArrowUpRight className="ml-auto" size={17} />
          </button>
        )
      })}
    </div>
  )
}

export function RequestForm({
  choose,
  start,
  children,
}: {
  choose: (s: Sample) => void
  start: (mode: 'analyse' | 'manual') => void
  children?: ReactNode
}) {
  const { request, consent, busy, error } = useWorkspace()
  const field = useRef<HTMLTextAreaElement>(null)
  const update = (request: string) => useWorkspace.setState({ request, error: '' })
  async function readClipboard() {
    const value = await paste()
    if (value !== null && field.current && useWorkspace.getState().request === request) {
      update(value)
      notify('Request pasted')
    }
    field.current?.focus()
  }
  return (
    <main className="entry">
      <div className="intro">
        <h1 tabIndex={-1}>Turn a client message into a clear project brief.</h1>
        <p>
          Identify confirmed requirements, uncover uncertainties and ask the right questions before
          you start.
        </p>
        <img src="/workflow.svg" alt="" />
      </div>
      {children}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          start('analyse')
        }}
      >
        <div className="row justify-between">
          <label className="row gap-2.5" htmlFor="client">
            <MessageSquareText className="violet" />
            Client request
          </label>
          <div className="row tools">
            <button className="quiet" type="button" disabled={busy} onClick={readClipboard}>
              <ClipboardPaste />
              Paste
            </button>
            <span className="divider" />
            <button
              className="quiet"
              type="button"
              disabled={busy || !request}
              onClick={() => {
                update('')
                field.current?.focus()
              }}
            >
              <X />
              Clear
            </button>
          </div>
        </div>
        <div className="writing">
          <textarea
            id="client"
            ref={field}
            value={request}
            readOnly={busy}
            placeholder="Paste your client’s message, email or project request here…"
            onChange={(e) => update(e.target.value)}
          />
          <span>
            {request.length.toLocaleString()} {request.length === 1 ? 'character' : 'characters'}
          </span>
        </div>
        <div className="action-line">
          <div>
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                disabled={busy}
                checked={consent}
                onChange={(e) => useWorkspace.setState({ consent: e.target.checked })}
              />
              I agree to external AI processing of this request.
            </label>
            <p className="flex items-start gap-2.5 small">
              <LockKeyhole size={15} />
              Remove confidential details first. Provider terms apply.
            </p>
          </div>
          <button disabled={busy || !request.trim() || !consent} className="primary analyse">
            <Sparkles size={19} />
            {busy ? 'Analysing…' : error ? 'Retry analysis' : 'Analyse request'}
          </button>
        </div>
        {busy && (
          <div role="status" className="skeleton">
            Waiting for analysis…
          </div>
        )}
        {request.trim() && !error && !busy && (
          <div className="row justify-between mt-3">
            <small className="muted">
              The draft stays in this tab. Remove personal details before sending.
            </small>
            <button type="button" className="quiet" onClick={() => start('manual')}>
              Edit manually without AI
            </button>
          </div>
        )}
        {error && (
          <div role="alert" className="alert row justify-between mt-4">
            <span>{error}</span>
            <button type="button" onClick={() => start('manual')}>
              Edit manually
            </button>
          </div>
        )}
      </form>
      <section className="examples">
        <h2>Try a sample request</h2>
        <SampleOptions choose={choose} />
      </section>
    </main>
  )
}
