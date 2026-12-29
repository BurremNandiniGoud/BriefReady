import { useMemo, useState } from 'react'
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { List, Network, RotateCcw } from 'lucide-react'
import { useWorkspace } from '../store/workspace'
import { graphFor, type DirectedGraph } from '../algorithms/directedGraph'
import { preview } from '../algorithms/scenarioEngine'
import { percent, readiness } from '../algorithms/readinessScore'
import { label, type DependencyNode, type Scenario } from '../services/contract'
import { textOf, referenceText } from '../features/document'

type ScopeNode = Node<
  { item: DependencyNode; title: string; focus: boolean; related: boolean },
  'scope'
>
function Scope({ data }: NodeProps<ScopeNode>) {
  const status = label(data.item)
  return (
    <div
      title={data.title}
      className={'scope ' + (data.focus ? 'focus-node' : data.related ? 'related-node' : '')}
    >
      <Handle type="target" position={Position.Top} />
      <div className={status.split(' ')[0]}>{status}</div>
      <strong>{data.title}</strong>
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}
const types = { scope: Scope }
// Assign each node a layer after its last predecessor. Break cycles by seeding a remaining node.
function layout(graph: DirectedGraph, ids: Set<string>) {
  const out = new Map([...ids].map((id) => [id, [] as string[]]))
  const count = new Map([...ids].map((id) => [id, 0]))
  for (const e of graph.edges()) {
    if (ids.has(e.from) && ids.has(e.to)) {
      out.get(e.from)!.push(e.to)
      count.set(e.to, count.get(e.to)! + 1)
    }
  }
  const queue = [...ids].filter((id) => !count.get(id))
  const level = new Map<string, number>(),
    seen = new Set<string>(),
    layers: string[][] = []
  function visitLayerQueue() {
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i]
      if (seen.has(current)) continue
      seen.add(current)
      const depth = level.get(current) ?? 0
      ;(layers[depth] ??= []).push(current)
      for (const next of out.get(current)!) {
        if (seen.has(next)) continue
        level.set(next, Math.max(depth + 1, level.get(next) ?? 0))
        count.set(next, count.get(next)! - 1)
        if (!count.get(next)) queue.push(next)
      }
    }
    queue.length = 0
  }
  visitLayerQueue()
  for (const seed of ids) {
    if (seen.has(seed)) continue
    queue.push(seed)
    visitLayerQueue()
  }
  const positions = new Map<string, { x: number; y: number }>()
  layers.forEach((row, y) =>
    row.forEach((id, x) => positions.set(id, { x: (x - row.length / 2) * 208, y: y * 146 })),
  )
  return positions
}
function Scenarios({
  options,
  choice,
  pick,
}: {
  options: Scenario[]
  choice?: string
  pick: (s?: string) => void
}) {
  const data = useWorkspace((s) => s.data)!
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
              <p className="violet">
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
  const { data, edits, selected, select } = useWorkspace()
  const graph = useMemo(() => graphFor(data!), [data])
  const all = [...graph.nodes.values()]
  const options = all.filter((n): n is Scenario => n.type === 'scenario')
  const [requested, setChoice] = useState<string>()
  const choice = options.find((n) => n.id === requested)?.id
  const [list, setList] = useState(false)
  const [whole, setWhole] = useState(false)
  const focus =
    graph.nodes.get(selected ?? '') ?? graph.nodes.get(options[0]?.decisionId ?? '') ?? all[0]
  if (!focus) return <div className="panel">No dependency nodes to show.</div>
  const downstream = new Set(graph.bfs(focus.id))
  const upstream = new Set(graph.bfs(focus.id, true))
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
  const positions = layout(graph, ids)
  const nodes: ScopeNode[] = [...ids].map((id) => {
    const item = graph.nodes.get(id)!,
      title = textOf(item, edits)
    return {
      id,
      type: 'scope',
      width: 184,
      height: 86,
      ariaLabel: label(item) + ' ' + title,
      position: positions.get(id)!,
      data: {
        item,
        title,
        focus: focus.id === id,
        related: upstream.has(id) || downstream.has(id),
      },
    }
  })
  const edges = graph
    .edges()
    .filter((e) => ids.has(e.from) && ids.has(e.to))
    .map((e) => {
      const color = e.hypothetical
        ? '#b598ff'
        : downstream.has(e.to) || upstream.has(e.from)
          ? '#49ddef'
          : '#7181a9'
      return {
        id: JSON.stringify([e.from, e.to]),
        source: e.from,
        target: e.to,
        type: 'smoothstep',
        style: {
          stroke: color,
          strokeWidth: 2,
          strokeDasharray: e.hypothetical ? '6 5' : undefined,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color },
      }
    })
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
          <button onClick={() => setList(!list)}>
            {list ? <Network /> : <List />}
            {list ? 'Show graph' : 'List view'}
          </button>
        </div>
        <div className="row">
          <select
            className="grow min-w-0 max-w-full"
            aria-label="Inspect node"
            value={focus.id}
            onChange={(e) => select(e.target.value)}
          >
            {visible.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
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
            <div className="canvas">
              <ReactFlow
                key={JSON.stringify([...ids])}
                nodes={nodes}
                edges={edges}
                nodeTypes={types}
                fitView
                fitViewOptions={{ padding: 0.12, maxZoom: 1.15 }}
                minZoom={0.08}
                maxZoom={2.5}
                colorMode="dark"
                nodesDraggable={false}
                nodesConnectable={false}
                deleteKeyCode={null}
                onNodeClick={(_, node) => select(node.id)}
              >
                <Background gap={18} color="#384466" />
                <Controls showInteractive={false} />
                <MiniMap
                  pannable
                  zoomable
                  bgColor="#131d34"
                  maskColor="#485b8666"
                  nodeColor={(n) => (n.id === focus.id ? '#57dcef' : '#9384d9')}
                  style={{ width: 105, height: 68 }}
                />
              </ReactFlow>
            </div>
            <div className="row small muted">
              <span className="cyan">⟶ Dependency</span>
              <span className="violet">⇢ Possible scope</span>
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
          <p className="small">
            {focus.sources?.map(referenceText).join(' · ') || 'Source unavailable'}
          </p>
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
