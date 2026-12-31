import {
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardPaste,
  LockKeyhole,
  MessageSquareText,
  ShoppingBag,
  ArrowRight,
  Pencil,
  Utensils,
  X,
} from 'lucide-react'
import { useState, useRef, type ReactNode } from 'react'
import { samples, type Sample } from '../fixtures'
import { useWorkspace } from '../store/workspace'
import { Modal, notify, paste } from './common'

export function SampleOptions({
  choose,
  preload,
}: {
  choose: (s: Sample) => void
  preload?: (sample: Sample) => void
}) {
  const busy = useWorkspace((state) => state.busy)
  return (
    <div className="samples">
      {samples.map((s, i) => {
        const Icon = [Utensils, ShoppingBag, BriefcaseBusiness][i]
        return (
          <div key={s.id} className="sample-option">
            <button onClick={() => choose(s)}>
              <span className="sample-icon">
                <Icon size={20} />
              </span>
              {s.title}
              <ArrowUpRight className="ml-auto" size={17} />
            </button>
            {preload && (
              <button
                className="quiet"
                disabled={busy}
                title={'Edit ' + s.title + ' request'}
                aria-label={'Edit example ' + (i + 1)}
                onClick={() => preload(s)}
              >
                <Pencil size={17} />
              </button>
            )}
          </div>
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
  const connected = !!import.meta.env.VITE_API_BASE_URL?.trim()
  const [replacement, setReplacement] = useState<Sample>()
  function fill(sample: Sample) {
    useWorkspace.setState({ request: sample.request, error: '', consent: false })
    setReplacement(undefined)
    requestAnimationFrame(() => field.current?.focus())
  }
  const field = useRef<HTMLTextAreaElement>(null)
  const count = Array.from(request).length
  const tooLong = connected && count > 12000
  const update = (request: string) => useWorkspace.setState({ request, error: '', consent: false })
  async function readClipboard() {
    const value = await paste()
    if (value !== null && field.current && useWorkspace.getState().request === request) {
      update(value)
      notify('Request pasted')
    }
    field.current?.focus()
  }
  return (
    <section className="entry" id="start" aria-labelledby="start-title">
      <div className="wrap">
        {children}
        <div className="request-grid">
          <div className="intro">
            <h2 id="start-title" className="display">
              Try it with a real request.
            </h2>
            <p>
              Paste a message or open a sample brief. Use the pencil to edit an example request.
            </p>
            <div className="examples">
              <h3>Local examples</h3>
              <SampleOptions
                choose={choose}
                preload={(s) => (request ? setReplacement(s) : fill(s))}
              />
              <p>Samples use prewritten results. No AI call.</p>
            </div>
            {replacement && (
              <Modal title="Replace your request?" close={() => setReplacement(undefined)}>
                <p>
                  Replace the text in the request box with the {replacement.title.toLowerCase()}{' '}
                  example?{children && ' Your paused brief stays in this tab.'}
                </p>
                <div className="row justify-end mt-5">
                  <button onClick={() => setReplacement(undefined)}>Cancel</button>
                  <button className="primary" onClick={() => fill(replacement)}>
                    Replace message
                  </button>
                </div>
              </Modal>
            )}
          </div>
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault()
              if (busy || !request.trim() || tooLong) return
              if (!connected) start('manual')
              else if (consent) start('analyse')
            }}
          >
            <div className="row justify-between">
              <label className="row gap-2.5" htmlFor="client">
                <MessageSquareText className="accent" />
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
                aria-describedby="character-count"
                aria-invalid={tooLong}
                placeholder="Paste your client’s message, email or project request here…"
                onChange={(e) => update(e.target.value)}
              />
              <span id="character-count" className={tooLong ? 'missing' : ''}>
                {count.toLocaleString()}
                {connected ? ' / 12,000' : count === 1 ? ' character' : ' characters'}
              </span>
            </div>
            {tooLong && (
              <p role="alert" className="missing mb-3">
                Shorten the message to 12,000 characters for analysis or edit manually.
              </p>
            )}
            {connected ? (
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
                    Remove confidential details before sending to Gemini.
                  </p>
                </div>
                <div className="form-actions">
                  <button
                    disabled={busy || !request.trim() || !consent || tooLong}
                    className="primary analyse"
                  >
                    <ArrowRight size={19} />
                    {busy ? 'Analysing…' : error ? 'Retry analysis' : 'Generate my brief'}
                  </button>
                  {!error && (
                    <button
                      type="button"
                      disabled={busy || !request.trim()}
                      onClick={() => start('manual')}
                    >
                      <Pencil size={16} /> Edit manually without AI
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="action-line offline">
                <p>
                  AI analysis isn’t connected. You can still build a brief manually in this tab.
                </p>
                <button className="primary analyse" disabled={!request.trim()}>
                  <ArrowRight size={19} /> Edit manually without AI
                </button>
              </div>
            )}
            {busy && (
              <div role="status" className="skeleton">
                Waiting for analysis…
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
        </div>
      </div>
    </section>
  )
}
