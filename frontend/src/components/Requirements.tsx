import { useState } from 'react'
import {
  ChevronDown,
  CircleCheck,
  CircleHelp,
  CircleMinus,
  GitFork,
  Pencil,
  MessageCircleQuestion,
} from 'lucide-react'
import { useWorkspace } from '../store/workspace'
import { readiness, band, percent } from '../algorithms/readinessScore'
import { active, isItem, type Item } from '../services/contract'
import { referenceText, textOf } from '../features/document'
import { rank } from '../algorithms/questionRanking'

export function Readiness() {
  const { data, previous } = useWorkspace()
  const { score, total, confirmed, outstanding } = readiness(data!.nodes)
  const delta = previous != null && score != null ? Math.round(score - previous) : null
  return (
    <section className="panel readiness">
      <div
        className="ring"
        style={{
          color:
            score === null
              ? 'var(--muted)'
              : score >= 70
                ? 'var(--confirmed)'
                : score < 40
                  ? 'var(--missing)'
                  : 'var(--unclear)',
        }}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="43" stroke="#2a3550" />
          <circle
            cx="50"
            cy="50"
            r="43"
            stroke="currentColor"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - (score ?? 0)}
          />
        </svg>
        <strong>{percent(score)}</strong>
      </div>
      <div>
        <h2>Brief readiness</h2>
        <div className="mt-1">{band(score)}</div>
        <p className="mt-1">
          {confirmed} of {total} decisions confirmed · {outstanding} outstanding
        </p>
        {previous !== undefined && (
          <p className="cyan">
            Previous {percent(previous)}
            {delta !== null ? ' (' + (delta >= 0 ? '+' : '') + delta + ' percentage points)' : ''}
          </p>
        )}
        <details className="small mt-1">
          <summary>How it’s calculated</summary>Confirmed applicable decisions ÷ all applicable
          decisions × 100. Checklist progress is separate. Readiness measures completeness. Human
          approval is still required.
        </details>
      </div>
    </section>
  )
}

function RequirementRow({ n }: { n: Item }) {
  const { data, selected, select, edit, edits, manualIds } = useWorkspace()
  const [editing, setEditing] = useState(false)
  const selectedHere = selected === n.id
  const text = textOf(n, edits)
  const related = selectedHere ? rank(data!).filter((q) => q.decisionId === n.id) : []
  const Icon =
    n.status === 'confirmed' ? CircleCheck : n.status === 'unclear' ? CircleHelp : CircleMinus
  return (
    <div id={'item-' + n.id} className={'requirement ' + (selectedHere ? 'chosen' : '')}>
      <div className="flex items-center">
        <button
          aria-expanded={selectedHere}
          className="req-title"
          onClick={() => {
            setEditing(false)
            select(selectedHere ? undefined : n.id)
          }}
        >
          <Icon className={n.status} />
          <span>
            {text || 'To be confirmed'}
            {Object.hasOwn(edits.text, n.id) ? (
              <small className="violet block">User-modified</small>
            ) : manualIds.includes(n.id) ? (
              <small className="violet block">Manual answer</small>
            ) : null}
            {edits.removed.includes(n.id) && (
              <small className="muted block">Removed from brief</small>
            )}
          </span>
          <span className={'badge ml-auto ' + n.status}>{n.status}</span>
          <ChevronDown className={selectedHere ? 'rotate-180' : ''} />
        </button>
        <button
          aria-label={'Edit ' + n.title}
          title="Edit requirement"
          className="quiet"
          onClick={() => {
            select(n.id)
            setEditing(true)
          }}
        >
          <Pencil size={15} />
        </button>
      </div>
      {selectedHere && (
        <div className="detail stack">
          {editing && (
            <div className="row">
              <textarea
                aria-label="Requirement wording"
                value={text}
                onChange={(e) => edit({ text: { ...edits.text, [n.id]: e.target.value } })}
              />
              <button onClick={() => setEditing(false)}>Done</button>
              <small className="muted">
                Editing wording leaves the original decision status intact.
              </small>
            </div>
          )}
          {n.description && <p>{n.description}</p>}
          {Object.hasOwn(edits.text, n.id) && <p>Original wording · {n.title}</p>}
          {n.sources?.length ? (
            n.sources.map((s, i) => (
              <p className="cyan" key={i}>
                {referenceText(s)}
              </p>
            ))
          ) : (
            <p>Source unavailable</p>
          )}
          {related.map((q) => (
            <button key={q.id} onClick={() => select(q.id, 'Questions')}>
              <MessageCircleQuestion />
              {q.title}
            </button>
          ))}
          <div>
            <button onClick={() => select(n.id, 'Dependency graph')}>
              <GitFork />
              View dependencies
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function Requirements() {
  const { data, tab } = useWorkspace()
  const items = data!.nodes.filter(isItem).filter(active)
  const review = data!.nodes.filter(
    (n) => n.applicable !== false && !n.scenarioId && !active(n) && n.type !== 'scenario',
  )
  return (
    <>
      <section className="panel">
        <div className="row justify-between mb-3">
          <h2>Requirements</h2>
          {tab === 'Requirements' && <span className="muted small">{items.length} items</span>}
        </div>
        {(['confirmed', 'unclear', 'missing'] as const).map((status) => {
          const rows = items.filter((n) => n.status === status)
          return rows.length ? (
            rows.map((n) => <RequirementRow n={n} key={n.id} />)
          ) : (
            <p className="py-2" key={status}>
              No {status} {status === 'missing' ? 'decisions' : 'requirements'}.
            </p>
          )
        })}
      </section>
      {['Exclusions', 'Conflicts', 'Awaiting review'].map((heading, i) => {
        const group = review.filter(
          (n) =>
            (n.type === 'exclusion' || (isItem(n) && n.status === 'excluded')
              ? 0
              : n.type === 'conflict'
                ? 1
                : 2) === i,
        )
        return (
          !!group.length && (
            <section key={heading} className="panel">
              <h2>{heading}</h2>
              {group.map((n) => (
                <div className="record" key={n.id}>
                  {n.title}
                  <p>{n.description}</p>
                  {n.sources?.length ? (
                    n.sources.map((s, i) => (
                      <p className="small" key={i}>
                        {referenceText(s)}
                      </p>
                    ))
                  ) : (
                    <p>Source unavailable</p>
                  )}
                </div>
              ))}
            </section>
          )
        )
      })}
    </>
  )
}
