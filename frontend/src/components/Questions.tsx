import { Copy, Send } from 'lucide-react'
import { bands, clientMessage, type Ranked } from '../algorithms/questionRanking'
import { change, useWorkspace } from '../store/workspace'
import { copy } from './common'

function Question({ q }: { q: Ranked }) {
  const { data, answers, busy, consent, mode, respond, record, select, selected } = useWorkspace()
  const answer = answers.get(q.id) ?? ''
  const related = data!.nodes.find((n) => n.id === q.decisionId)
  return (
    <article
      id={'question-' + q.id}
      className={'panel stack ' + (selected === q.id ? 'chosen' : '')}
    >
      <div className="row justify-between">
        <span
          className={
            'badge ' +
            (q.band === 'Critical' ? 'missing' : q.band === 'High priority' ? 'unclear' : 'accent')
          }
        >
          {q.band} · {q.score}/100
        </span>
        <span className="small muted">Unanswered</span>
        <button className="quiet ml-auto" onClick={() => copy(q.title)}>
          <Copy />
          Copy question
        </button>
      </div>
      <h3>{q.title}</h3>
      <p>
        {q.reason} · {q.impact} affected {q.impact === 1 ? 'decision' : 'decisions'}
      </p>
      <div>
        Related to{' '}
        <button className="quiet" onClick={() => select(q.decisionId, 'Requirements')}>
          {related?.title}
        </button>
      </div>
      <textarea
        rows={2}
        readOnly={busy}
        aria-label={'Answer to ' + q.title}
        value={answer}
        placeholder="Enter the client’s answer…"
        onChange={(e) => change({ answers: new Map(answers).set(q.id, e.target.value) })}
      />
      <div className="row">
        {mode === 'live' && (
          <button
            className="primary"
            disabled={!consent || !answer.trim() || busy}
            onClick={() => respond(q)}
          >
            <Send />
            Analyse answer
          </button>
        )}
        <button disabled={!answer.trim() || busy} onClick={() => record(q)}>
          Mark resolved manually
        </button>
      </div>
      {mode === 'live' && !consent && (
        <p className="small">To analyse answers, enable processing under Client reply.</p>
      )}
      <small className="muted">
        Manual resolution confirms the related decision in this draft and labels your answer.
      </small>
    </article>
  )
}
export function Questions({ ranked, compact = false }: { ranked: Ranked[]; compact?: boolean }) {
  const { data, select } = useWorkspace()
  const high = ranked.filter((q) => q.score >= 65)
  const past = data!.nodes.filter(
    (n) => n.type === 'question' && !n.scenarioId && !ranked.some((q) => q.id === n.id),
  )
  return (
    <>
      <section className="panel stack">
        <div className="row justify-between">
          <h2>Clarification questions · {ranked.length}</h2>
          {compact && (
            <button onClick={() => select(undefined, 'Questions')}>Review questions</button>
          )}
        </div>
        {!ranked.length && <p>No open questions.</p>}
        {compact ? (
          ranked.slice(0, 3).map((q) => (
            <button key={q.id} className="question-link" onClick={() => select(q.id, 'Questions')}>
              <span
                className={
                  'badge ' +
                  (q.band === 'Critical'
                    ? 'missing'
                    : q.band === 'High priority'
                      ? 'unclear'
                      : 'accent')
                }
              >
                {q.band}
              </span>
              {q.title}
            </button>
          ))
        ) : (
          <div className="row">
            <button disabled={!ranked.length} onClick={() => copy(clientMessage(ranked))}>
              <Copy />
              Copy all unanswered
            </button>
            <button disabled={!high.length} onClick={() => copy(clientMessage(high))}>
              <Copy />
              Copy high & critical
            </button>
          </div>
        )}
      </section>
      {!compact &&
        bands.map((b) => {
          const group = ranked.filter((q) => q.band === b)
          return group.length ? (
            <section className="stack" key={b}>
              <h2>{b}</h2>
              {group.map((q) => (
                <Question q={q} key={q.id} />
              ))}
            </section>
          ) : null
        })}
      {!compact && !!past.length && (
        <details className="panel">
          <summary>Resolved & inactive ({past.length})</summary>
          {past.map(
            (n) =>
              n.type === 'question' && (
                <div className="record" key={n.id}>
                  {n.title}
                  <p>
                    {n.resolved ? 'Resolved' : 'Inactive'} · {n.answer || 'No answer recorded'}
                  </p>
                </div>
              ),
          )}
        </details>
      )}
    </>
  )
}
