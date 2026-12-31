import { useState } from 'react'
import {
  ChevronDown,
  CircleCheck,
  CircleHelp,
  CirclePlus,
  Ban,
  TriangleAlert,
  FileQuestion,
  GitFork,
  Pencil,
  MessageCircleQuestion,
} from 'lucide-react'
import { useWorkspace } from '../store/workspace'
import { readiness, band, percent } from '../algorithms/readinessScore'
import { active, isItem, type DependencyNode } from '../services/contract'
import { QuoteDetails } from './Evidence'
import { useReview } from '../features/evidence'
import { textOf } from '../features/document'
import { rank } from '../algorithms/questionRanking'

export function Readiness() {
  const { previous } = useWorkspace()
  const data = useReview()
  const { score, total, confirmed, outstanding } = readiness(data!.nodes)
  const delta = previous != null && score != null ? Math.round(score - previous) : null
  return (
    <section className="panel readiness" aria-live="polite">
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
                  : 'var(--accent)',
        }}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="43" stroke="var(--line)" />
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
      <div className="readiness-summary">
        <div className="row">
          <h2>Brief readiness</h2>
          <span className="badge accent">{band(score)}</span>
        </div>
        <p className="mt-1">
          {confirmed} of {total} {total === 1 ? 'decision' : 'decisions'} confirmed · {outstanding}{' '}
          outstanding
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

function RequirementRow({ n }: { n: DependencyNode }) {
  const status = isItem(n)
    ? n.status
    : n.type === 'conflict'
      ? 'conflict'
      : n.type === 'exclusion'
        ? 'excluded'
        : 'unsupported'
  const { data, selected, select, edit, edits, manualIds } = useWorkspace()
  const [editing, setEditing] = useState(false)
  const selectedHere = selected === n.id
  const text = textOf(n, edits)
  const related = selectedHere ? rank(data!).filter((q) => q.decisionId === n.id) : []
  const Icon = {
    confirmed: CircleCheck,
    unclear: CircleHelp,
    missing: CirclePlus,
    conflict: TriangleAlert,
    excluded: Ban,
    unsupported: FileQuestion,
  }[status]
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
          <Icon className={status} />
          <span>
            {text || 'To be confirmed'}
            {Object.hasOwn(edits.text, n.id) ? (
              <small className="accent block">User-modified</small>
            ) : manualIds.includes(n.id) ? (
              <small className="accent block">Manual answer</small>
            ) : null}
            {edits.removed.includes(n.id) && (
              <small className="muted block">Removed from brief</small>
            )}
          </span>
          <span className={'badge ml-auto ' + status}>
            {status === 'unsupported' ? 'Needs review' : status}
          </span>
          <ChevronDown className={selectedHere ? 'rotate-180' : ''} />
        </button>
        <button
          aria-label={'Edit ' + n.title}
          title="Edit requirement"
          className="quiet"
          onClick={() => {
            select(n.id)
            setEditing(true)
            requestAnimationFrame(() =>
              document
                .getElementById('item-' + n.id)
                ?.querySelector('textarea')
                ?.focus(),
            )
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
              <button
                className="primary"
                onClick={() => {
                  setEditing(false)
                  document
                    .getElementById('item-' + n.id)
                    ?.querySelector('button')
                    ?.focus()
                }}
              >
                Done
              </button>
              <small className="muted">
                Editing wording leaves the original decision status intact.
              </small>
            </div>
          )}
          {n.description && <p>{n.description}</p>}
          {Object.hasOwn(edits.text, n.id) && <p>Original wording · {n.title}</p>}
          <QuoteDetails item={n} />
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
  const { tab } = useWorkspace()
  const data = useReview()
  const items = data!.nodes.filter(isItem).filter(active)
  const review = data!.nodes.filter(
    (n) => n.applicable !== false && !n.scenarioId && !active(n) && n.type !== 'scenario',
  )
  return (
    <>
      <section className="panel requirements">
        <div className="row justify-between mb-3">
          <h2>Requirements</h2>
          <span className="muted small">
            {tab === 'Requirements'
              ? items.length + (items.length === 1 ? ' item' : ' items')
              : 'Select an item to see its source'}
          </span>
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
              {i === 2 && (
                <p className="small mb-3">
                  These suggestions stay out of the brief until you review them. Add any approved
                  wording in the editor.
                </p>
              )}
              {group.map((n) => (
                <RequirementRow key={n.id} n={n} />
              ))}
            </section>
          )
        )
      })}
    </>
  )
}
