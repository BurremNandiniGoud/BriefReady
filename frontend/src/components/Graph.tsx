import { useMemo, useState } from 'react'
import { GraphCanvas, FullScreenGraph } from './GraphCanvas'
import { List, Network, RotateCcw } from 'lucide-react'
import { useWorkspace } from '../store/workspace'
import { graphFor } from '../algorithms/directedGraph'
import { preview } from '../algorithms/scenarioEngine'
import { percent, readiness } from '../algorithms/readinessScore'
import { label, type Scenario } from '../services/contract'
import { useReview } from '../features/evidence'
import { QuoteDetails } from './Evidence'
import { textOf } from '../features/document'

function Scenarios({
  options,
  choice,
  pick,
}: {
  options: Scenario[]
  choice?: string
  pick: (s?: string) => void
}) {
  const data = useReview()!
  if (!options.length) return null
  return (
    <section className="panel stack">
      <h2>What if?</h2>
      <p>
        Possible scope only. Each preview assumes the linked decision is settled and includes the
        new decisions below. Your brief stays unchanged.
      </p>
      <div className="row">
        {options.map((n) => (
          <button key={n.id} aria-pressed={n.id === choice} onClick={() => pick(n.id)}>
            {n.title}
          </button>
        ))}
        <button onClick={() => pick()} className="quiet" disabled={!choice}>
          <RotateCcw />
          Reset scenario
        </button>
      </div>
      <div className="compare">
        {options.map((n) => {
          const result = preview(data, n)
          return (
            <div key={n.id} className={'option ' + (choice === n.id ? 'chosen' : '')}>
              <h3>{n.title}</h3>
              <p className="accent">
                Readiness {percent(readiness(data.nodes).score)} → {percent(result.readiness.score)}
              </p>
              <p className="mt-2">Affected decisions</p>
              <div>
                {[
                  data.nodes.find((d) => d.id === n.decisionId)?.title,
                  ...result.affected.map((d) => d.title),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {result.items.map((item) => (
                <div key={item.id} className="mt-2">
                  <p className="small capitalize">
                    {item.type === 'decision' ? 'Possible requirement' : item.type}
                  </p>
                  {item.title}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
export default function Graph() {
  const { edits, selected, select } = useWorkspace()
  const data = useReview()
  const graph = useMemo(() => graphFor(data!), [data])
  const all = [...graph.nodes.values()]
  const options = all.filter((n): n is Scenario => n.type === 'scenario')
  const [requested, setChoice] = useState<string>()
  const choice = options.find((n) => n.id === requested)?.id
  const [list, setList] = useState(false)
  const [whole, setWhole] = useState(false)
  const focus =
    graph.nodes.get(selected ?? '') ?? graph.nodes.get(options[0]?.decisionId ?? '') ?? all[0]
  if (!focus)
    return (
      <div className="panel empty">
        <Network size={36} aria-hidden="true" />
        No dependency nodes to show. Open a sample to explore connected decisions.
      </div>
    )
  const visible = all.filter(
    (n) =>
      !choice ||
      ((n.type !== 'scenario' || n.id === choice) && (!n.scenarioId || n.scenarioId === choice)),
  )
  const visibleIds = new Set(visible.map((n) => n.id))
  const connected = new Set([
    focus.id,
    ...graph.direct(focus.id),
    ...graph
      .edges()
      .filter((e) => e.from === focus.id)
      .map((e) => e.to),
  ])
  const ids = new Set(visible.filter((n) => whole || connected.has(n.id)).map((n) => n.id))
  const links = (keys: string[]) =>
    keys
      .filter((k) => visibleIds.has(k))
      .map((id) => (
        <button className="node-link" key={id} onClick={() => select(id)}>
          {graph.nodes.get(id)!.title}
        </button>
      ))
  const affected = graph.affected(focus.id, false).filter((d) => visibleIds.has(d.id))
  return (
    <>
      <section className="panel stack">
        <div className="row justify-between">
          <h2>Dependency graph</h2>
          <div className="row br-graph-actions">
            <button onClick={() => setList(!list)}>
              {list ? <Network /> : <List />}
              {list ? 'Show graph' : 'List view'}
            </button>
            <FullScreenGraph graph={graph} ids={visibleIds} initialId={focus.id} />
          </div>
        </div>
        <div className="row">
          <select
            className="node-picker"
            aria-label="Inspect node"
            value={focus.id}
            onChange={(e) => select(e.target.value)}
          >
            {visible.map((n) => (
              <option key={n.id} value={n.id}>
                {textOf(n, edits) || n.title}
              </option>
            ))}
          </select>
          {!list && (
            <button onClick={() => setWhole(!whole)}>
              {whole ? 'Focus selection' : 'Show full graph'}
            </button>
          )}
        </div>
        {list ? (
          <div className="node-list">
            {visible.map((n) => (
              <div className="record" key={n.id}>
                <button aria-pressed={focus.id === n.id} onClick={() => select(n.id)}>
                  {textOf(n, edits)} · {label(n)}
                </button>
                <p>
                  Depends on{' '}
                  {graph
                    .direct(n.id)
                    .filter((k) => visibleIds.has(k))
                    .map((k) => graph.nodes.get(k)?.title)
                    .join(', ') || 'no other item'}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <>
            <GraphCanvas graph={graph} ids={ids} focusId={focus.id} select={select} />
            <div className="row small muted">
              <span className="legend">Dependency</span>
              <span className="legend hypothetical">Possible scope</span>
              <span className="confirmed">Confirmed</span>
              <span className="unclear">Unclear</span>
              <span className="missing">Missing</span>
            </div>
          </>
        )}
        <div className="node-detail stack">
          <div className="row">
            <h3>{textOf(focus, edits)}</h3>
            <span className="badge">{label(focus)}</span>
          </div>
          {focus.description && <p>{focus.description}</p>}
          <QuoteDetails item={focus} />
          <div>
            Direct dependencies{' '}
            {links(graph.direct(focus.id)).length ? links(graph.direct(focus.id)) : '· None'}
          </div>
          <div>
            Indirect dependencies{' '}
            {links(graph.indirect(focus.id)).length ? links(graph.indirect(focus.id)) : '· None'}
          </div>
          <div>
            Downstream decisions · {affected.length} ({graph.affected(focus.id).length} open in
            current scope)
            <div>{links(affected.map((n) => n.id))}</div>
          </div>
        </div>
      </section>
      <Scenarios
        options={options}
        choice={choice}
        pick={(id) => {
          setChoice(id)
          select(id ?? options[0]?.decisionId)
          setWhole(false)
        }}
      />
    </>
  )
}
