import { useEffect, useRef, useState } from 'react'
import { History, MessageSquareText, Quote, Send } from 'lucide-react'
import { change, useWorkspace } from '../store/workspace'
import { referenceText } from '../features/document'
import { isItem, active, type SourceReference, type ChangeRecord } from '../services/contract'
import { Modal } from './common'

function range(text: string, s: SourceReference) {
  if (s.start !== undefined && s.end !== undefined && s.end > s.start && s.end <= text.length)
    return [s.start, s.end]
  const start = s.quote ? text.indexOf(s.quote) : -1
  return start < 0 ? null : [start, start + s.quote!.length]
}
function Message({ id, text }: { id: string; text: string }) {
  const { data, selected, select } = useWorkspace()
  const spans = data!.nodes.flatMap(
    (n) =>
      n.sources?.flatMap((s) => {
        if (!active(n) || !isItem(n) || s.messageId !== id) return []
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
            className={'quote' + (current ? ' marked' : '')}
            onClick={() => {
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
export function Evidence() {
  const {
    messages,
    data,
    selected,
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
    const el = scroll.current,
      mark = el?.querySelector<HTMLElement>('.marked')
    if (el && mark)
      el.scrollTop +=
        mark.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight / 3
  }, [selected, tab, messages])
  return (
    <aside className="stack">
      <section className="panel evidence">
        <div className="row justify-between mb-4">
          <h2 className="row">
            <MessageSquareText className="violet" />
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
              <Message id={id} text={text} />
            </div>
          ))}
        </div>
        <div aria-live="polite" className="selected-source">
          <strong className="row mb-1">
            <Quote />
            Selected evidence
          </strong>
          {!item
            ? 'Choose a requirement to see its source.'
            : item.sources?.length
              ? item.sources.map((s, i) => {
                  const text = messages.get(s.messageId) ?? '',
                    r = range(text, s)
                  return (
                    <div key={i}>
                      {referenceText(r ? { ...s, quote: text.slice(r[0], r[1]) } : s)}
                    </div>
                  )
                })
              : 'Source unavailable'}
        </div>
      </section>
      <section className="panel stack">
        <h2>Client reply</h2>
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
              Local notes only. Use the editor or record an answer in Questions. Free-text
              interpretation requires a live analysis.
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
            <strong>{summary.length} changes</strong>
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
