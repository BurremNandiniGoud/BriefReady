import { useEffect, useRef, useState } from 'react'
import {
  History,
  MessageSquareText,
  Quote,
  Reply,
  Send,
  X,
  CheckCheck,
  TriangleAlert,
} from 'lucide-react'
import { change, useWorkspace } from '../store/workspace'
import { referenceText } from '../features/document'
import { isItem, type DependencyNode, type ChangeRecord } from '../services/contract'
import { Modal } from './common'

import { range } from '../features/evidence'
export function QuoteDetails({ item }: { item: DependencyNode }) {
  const messages = useWorkspace((s) => s.messages)
  if (isItem(item) && item.status === 'missing')
    return <p>No supporting statement found in the request.</p>
  if (!item.sources?.length) return <p>Source unavailable. Review with the client.</p>
  return (
    <>
      {item.sources.map((s, i) => {
        const text = messages.get(s.messageId) ?? ''
        const hit = range(text, s)
        return (
          <div className="quote-detail" key={i}>
            <small className={hit ? 'confirmed' : 'unclear'}>
              {hit ? <CheckCheck size={16} /> : <TriangleAlert size={16} />}
              {hit ? 'Exact match' : 'Unverified quote'} · {s.label}
            </small>
            {hit ? (
              <q>{text.slice(hit[0], hit[1])}</q>
            ) : (
              <p>
                {s.quote
                  ? 'Could not match “' + s.quote + '” to this message.'
                  : 'Check the original message.'}
              </p>
            )}
          </div>
        )
      })}
    </>
  )
}
function Message({ id, text, onJump }: { id: string; text: string; onJump: () => void }) {
  const { data, selected, select } = useWorkspace()
  const spans = data!.nodes.flatMap(
    (n) =>
      n.sources?.flatMap((s) => {
        if (
          n.applicable === false ||
          n.scenarioId ||
          s.messageId !== id ||
          (isItem(n)
            ? n.status === 'missing'
            : !['conflict', 'exclusion', 'unsupported'].includes(n.type))
        )
          return []
        const r = range(text, s)
        return r ? [{ from: r[0], to: r[1], node: n.id }] : []
      }) ?? [],
  )
  const boundaries = [...new Set([0, text.length, ...spans.flatMap((s) => [s.from, s.to])])].sort(
    (a, b) => a - b,
  )
  return (
    <div className="message">
      {boundaries.slice(1).map((to, i) => {
        const from = boundaries[i],
          value = text.slice(from, to)
        const options = spans.filter((s) => s.from <= from && s.to >= to)
        if (!options.length) return value
        const current = options.find((s) => s.node === selected)
        const target = current ?? options[0]
        return (
          <button
            key={to}
            aria-pressed={!!current}
            className={'quote' + (current ? ' marked' : '')}
            onClick={() => {
              onJump()
              select(target.node, 'Requirements')
            }}
          >
            {value}
          </button>
        )
      })}
    </div>
  )
}
function Changes({ changes }: { changes: ChangeRecord[] }) {
  return (
    <div className="stack">
      {changes.map((c, i) => (
        <div className="record" key={i}>
          <p>{c.previous}</p>
          <div>→ {c.updated}</div>
          {c.source && <p className="cyan small">{referenceText(c.source)}</p>}
          <p className="small">
            {c.reason} · {new Date(c.timestamp).toLocaleString()}
          </p>
        </div>
      ))}
    </div>
  )
}
export function Evidence({ onJump }: { onJump: () => void }) {
  const {
    messages,
    data,
    selected,
    select,
    reply,
    respond,
    mode,
    consent,
    sample,
    demoReply,
    sampleApplied,
    history,
    summary,
    busy,
    error,
    tab,
  } = useWorkspace()
  const [show, setShow] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const item = data!.nodes.find((n) => n.id === selected)
  useEffect(() => {
    const el = scroll.current
    const mark = el?.querySelector<HTMLElement>('.marked')
    if (!el || !mark) return
    const reveal = () => {
      if (!el.clientHeight) return
      const viewport = el.getBoundingClientRect()
      const quote = mark.getBoundingClientRect()
      if (quote.top < viewport.top || quote.bottom > viewport.bottom) {
        const context = Math.max(0, (viewport.height - quote.height) / 2)
        el.scrollTop += quote.top - viewport.top - context
      }
      const panel = el.closest('aside')
      if (panel && panel.scrollTop > 0) panel.scrollTop = 0
    }
    reveal()
    // The message can be hidden while selecting a requirement on a narrow screen.
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(reveal)
    observer.observe(el)
    return () => observer.disconnect()
  }, [selected, tab, messages])
  return (
    <aside className="stack">
      <section className="panel evidence">
        <div className="row justify-between mb-4">
          <h2 className="row">
            <MessageSquareText className="accent" />
            Client message
          </h2>
          <button className="quiet" onClick={() => setShow(true)}>
            <History />
            History
          </button>
        </div>
        <div className="sources" ref={scroll}>
          {[...messages].map(([id, text]) => (
            <div key={id}>
              {id !== 'request' && (
                <h3 className="small mt-4 mb-1">
                  {id.startsWith('manual-') ? 'Manual answer' : 'Client reply'}
                </h3>
              )}
              <Message id={id} text={text} onJump={onJump} />
            </div>
          ))}
        </div>
        <div aria-live="polite" className="selected-source" key={selected}>
          <div className="row justify-between">
            <strong className="row">
              <Quote />
              Selected evidence
            </strong>
            {item && (
              <button className="quiet" aria-label="Dismiss evidence" onClick={() => select()}>
                <X />
              </button>
            )}
          </div>
          {item ? <QuoteDetails item={item} /> : <p>Choose a requirement to see its source.</p>}
        </div>
      </section>
      <section className="panel stack follow-up">
        <h2 className="row">
          <Reply className="accent" />
          Client reply
        </h2>
        {sample && (
          <div className="stack">
            <p className="small">Sample mode uses prewritten data. No AI processing.</p>
            {!sampleApplied && (
              <>
                <blockquote>{sample.reply}</blockquote>
                <button onClick={demoReply} className="primary">
                  Apply sample reply
                </button>
              </>
            )}
          </div>
        )}
        <details open={mode !== 'sample'}>
          <summary>Enter a follow-up message</summary>
          <textarea
            aria-label="Client reply"
            className="mt-3"
            rows={3}
            readOnly={busy}
            value={reply}
            onChange={(e) => change({ reply: e.target.value })}
            placeholder="Paste the client’s reply…"
          />
          {mode === 'live' ? (
            <>
              <p className="small mt-2">
                Automatic replies require a service with reply processing. You can also record
                answers in Questions.
              </p>
              <label className="flex gap-2 my-3 small">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={busy}
                  onChange={(e) => change({ consent: e.target.checked })}
                />
                I consent to external AI processing of replies. Remove confidential details first.
              </label>
              <button disabled={busy || !consent || !reply.trim()} onClick={() => respond()}>
                <Send />
                {error ? 'Retry reply' : 'Review reply'}
              </button>
            </>
          ) : (
            <p className="small mt-2">
              Local notes only. Use the editor or record an answer in Questions.
            </p>
          )}
        </details>
        {busy && (
          <div role="status" className="skeleton">
            Waiting for reply analysis…
          </div>
        )}
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        {summary && (
          <div role="status">
            <strong>
              {summary.length} {summary.length === 1 ? 'change' : 'changes'}
            </strong>
            <details>
              <summary>Review changes</summary>
              <Changes changes={summary} />
            </details>
          </div>
        )}
      </section>
      {show && (
        <Modal title="Activity history" close={() => setShow(false)}>
          {history.length ? (
            <Changes changes={history} />
          ) : (
            <p>Decision and reply updates will appear here.</p>
          )}
        </Modal>
      )}
    </aside>
  )
}
