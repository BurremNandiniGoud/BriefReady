import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Maximize2, Minus, Plus, Scan } from 'lucide-react'
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useStore,
  useViewport,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { type DirectedGraph } from '../algorithms/directedGraph'
import { textOf } from '../features/document'
import { label, type DependencyNode } from '../services/contract'
import { useWorkspace } from '../store/workspace'
import './graphCanvas.css'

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
function layout(graph: DirectedGraph, ids: Set<string>, dx = 208, dy = 146) {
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
    row.forEach((id, x) => positions.set(id, { x: (x - row.length / 2) * dx, y: y * dy })),
  )
  return positions
}

// Keep connected groups together, then pick a row width that fits the viewport.
// Only display positions change. No dependency is removed or inferred here.
function pack(graph: DirectedGraph, ids: Set<string>, width: number, height: number) {
  const neighbours = new Map([...ids].map((id) => [id, [] as string[]]))
  for (const { from, to } of graph.edges()) {
    if (!ids.has(from) || !ids.has(to)) continue
    neighbours.get(from)!.push(to)
    neighbours.get(to)!.push(from)
  }
  const seen = new Set<string>()
  const groups = []
  for (const id of ids) {
    if (seen.has(id)) continue
    const group = new Set([id])
    for (const current of group) {
      seen.add(current)
      for (const next of neighbours.get(current)!) group.add(next)
    }
    const points = layout(graph, group, 250, 144)
    const xs = [...points.values()].map((p) => p.x)
    const ys = [...points.values()].map((p) => p.y)
    const left = Math.min(...xs)
    groups.push({ points, left, w: Math.max(...xs) - left + 250, h: Math.max(...ys) + 144 })
  }
  groups.sort((a, b) => b.h - a.h || b.w - a.w)
  type Row = { x: number; y: number; groups: typeof groups }
  let best: Row[] = [],
    bestScale = 0,
    bestWidth = 0
  const widest = Math.max(...groups.map((g) => g.w))
  const total = groups.reduce((sum, g) => sum + g.w, 0)
  for (let limit = widest; limit <= total; limit += 250) {
    const rows: Row[] = []
    let w = 0,
      h = 0
    for (const group of groups) {
      let row = rows.at(-1)
      if (!row || row.x + group.w > limit) {
        row = { x: 0, y: h, groups: [] }
        rows.push(row)
        h += group.h
      }
      row.groups.push(group)
      row.x += group.w
      w = Math.max(w, row.x)
    }
    const scale = Math.min(width / (w - 30), height / (h - 40))
    if (scale > bestScale) {
      bestScale = scale
      best = rows
      bestWidth = w
    }
  }
  const positions = new Map<string, { x: number; y: number }>()
  for (const row of best) {
    let x = (bestWidth - row.x) / 2
    for (const g of row.groups) {
      g.points.forEach((p, id) => positions.set(id, { x: x + p.x - g.left, y: row.y + p.y }))
      x += g.w
    }
  }
  return positions
}

type NetworkProps = { graph: DirectedGraph; ids: Set<string> }
type CanvasProps = NetworkProps & {
  focusId: string
  select: (id: string) => void
  bounds?: { width: number; height: number }
}
const inlineFit = { padding: { top: '20px', bottom: '92px', x: '18px' }, maxZoom: 1.15 } as const
const fitOptions = { padding: 0.075, minZoom: 0.01, maxZoom: 1.28 }

// React Flow fits on mount. Fit again only when the visible canvas changes size,
// keeping manual zoom and pan through edits and full-screen round trips.
function ResizeToFit() {
  const { fitView } = useReactFlow()
  const width = useStore((state) => state.width)
  const height = useStore((state) => state.height)
  const lastSize = useRef<{ width: number; height: number }>(undefined)
  useEffect(() => {
    if (!width || !height) return
    const previous = lastSize.current
    lastSize.current = { width, height }
    if (previous && (previous.width !== width || previous.height !== height)) {
      void fitView(inlineFit)
    }
  }, [width, height, fitView])
  return null
}

export function GraphCanvas({ graph, ids, focusId, select, bounds }: CanvasProps) {
  const edits = useWorkspace((s) => s.edits)
  const expanded = !!bounds
  const downstream = new Set(graph.bfs(focusId))
  const upstream = new Set(graph.bfs(focusId, true))
  const positions = useMemo(
    () => (bounds ? pack(graph, ids, bounds.width, bounds.height) : layout(graph, ids)),
    [graph, ids, bounds],
  )
  const nodes: ScopeNode[] = [...ids].map((id) => {
    const item = graph.nodes.get(id)!,
      title = textOf(item, edits)
    return {
      id,
      type: 'scope',
      width: expanded ? 220 : 184,
      height: expanded ? 104 : 86,
      ariaLabel: label(item) + ' ' + title,
      position: positions.get(id)!,
      data: {
        item,
        title,
        focus: focusId === id,
        related: upstream.has(id) || downstream.has(id),
      },
    }
  })
  const edges = graph
    .edges()
    .filter((e) => ids.has(e.from) && ids.has(e.to))
    .map((e) => {
      const color = e.hypothetical
        ? 'var(--muted)'
        : downstream.has(e.to) || upstream.has(e.from)
          ? 'var(--wine)'
          : 'var(--edge)'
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
  return (
    <div className="canvas">
      <ReactFlow
        id={expanded ? 'expanded-graph' : 'brief-graph'}
        key={JSON.stringify([...ids])}
        nodes={nodes}
        edges={edges}
        nodeTypes={types}
        fitView
        fitViewOptions={expanded ? fitOptions : inlineFit}
        minZoom={expanded ? 0.01 : 0.08}
        maxZoom={2.5}
        colorMode="light"
        nodesDraggable={false}
        nodesConnectable={false}
        deleteKeyCode={null}
        onNodeClick={(_, node) => select(node.id)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          const id = (event.target as HTMLElement).closest<HTMLElement>('.react-flow__node')
            ?.dataset.id
          if (id && ids.has(id)) {
            event.preventDefault()
            select(id)
          }
        }}
      >
        <Background id={expanded ? 'expanded' : 'inline'} gap={18} color="var(--edge)" />
        {!expanded && (
          <>
            <ResizeToFit />
            <Controls orientation="horizontal" fitViewOptions={inlineFit} showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              bgColor="var(--paper)"
              maskColor="#681f3c17"
              nodeColor={(n) => (n.id === focusId ? 'var(--bordeaux)' : 'var(--edge)')}
              style={{ width: 105, height: 68 }}
            />
          </>
        )}
      </ReactFlow>
    </div>
  )
}

function cameraTiming() {
  return { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180 }
}
function CameraControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const { zoom } = useViewport()
  return (
    <div className="br-camera">
      <div className="br-zoom">
        <button
          type="button"
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => void zoomOut(cameraTiming())}
        >
          <Minus />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => void zoomIn(cameraTiming())}
        >
          <Plus />
        </button>
      </div>
      <button
        type="button"
        aria-label="Fit all"
        title="Fit all items in view"
        onClick={() => void fitView({ ...fitOptions, ...cameraTiming() })}
      >
        <Scan />
        <span>Fit all</span>
      </button>
    </div>
  )
}

type ViewerProps = NetworkProps & { initialId: string }

function Viewer({ graph, ids, initialId, close }: ViewerProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [bounds, setBounds] = useState<{ width: number; height: number }>()
  const [inspected, inspect] = useState(initialId)
  const item = graph.nodes.get(ids.has(inspected) ? inspected : [...ids][0])!
  const edits = useWorkspace((s) => s.edits)
  const count = graph.edges().filter((e) => ids.has(e.from) && ids.has(e.to)).length
  useLayoutEffect(() => {
    const element = dialog.current!
    const container = stage.current!
    const root = document.documentElement
    const previous = document.activeElement
    const { scrollX, scrollY } = window
    // A layout change while rotating the device can move a list's anchor.
    const list = element.closest('.panel')?.querySelector<HTMLElement>('.node-list')
    const listTop = list?.scrollTop ?? 0
    const { overflow, scrollbarGutter } = root.style
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable'
    root.style.overflow = 'hidden'
    element.showModal()
    function measure() {
      const width = container.clientWidth,
        height = container.clientHeight
      if (width && height)
        setBounds((old) =>
          old?.width === width && old.height === height ? old : { width, height },
        )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    return () => {
      observer.disconnect()
      element.close()
      root.style.overflow = overflow
      root.style.scrollbarGutter = scrollbarGutter
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
      if (list) list.scrollTop = listTop
      window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' })
    }
  }, [])
  return (
    <dialog
      className="br-graph-window"
      aria-label="Full screen dependency graph"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <ReactFlowProvider>
        <div className="br-graph-top">
          <button
            type="button"
            className="br-return"
            aria-label="Back to brief"
            title="Back to brief (Esc)"
            onClick={close}
          >
            <ArrowLeft />
            <span>
              Back<span className="br-back-extra"> to brief</span>
            </span>
          </button>
          <h2>Dependency graph</h2>
          <span className="br-graph-total">
            {ids.size} {ids.size === 1 ? 'item' : 'items'} · {count}{' '}
            {count === 1 ? 'link' : 'links'}
          </span>
          <CameraControls />
        </div>
        <div className="br-graph-stage" ref={stage}>
          {bounds && (
            <ExpandedCanvas
              graph={graph}
              ids={ids}
              focusId={item.id}
              select={inspect}
              bounds={bounds}
            />
          )}
        </div>
        <div className="br-graph-bottom">
          <div className="br-graph-current" aria-live="polite">
            <span className={'badge ' + label(item).split(' ')[0]}>{label(item)}</span>
            <strong>{textOf(item, edits)}</strong>
          </div>
          <span className="br-graph-help">
            Drag to pan · Scroll to zoom · <kbd>Esc</kbd> to return
          </span>
        </div>
      </ReactFlowProvider>
    </dialog>
  )
}

function ExpandedCanvas(props: CanvasProps) {
  const { fitView } = useReactFlow()
  useEffect(() => {
    const id = requestAnimationFrame(() => void fitView(fitOptions))
    return () => cancelAnimationFrame(id)
  }, [fitView, props.bounds, props.ids])
  return <GraphCanvas {...props} />
}

export function FullScreenGraph(props: ViewerProps) {
  const entry = useId()
  const [open, setOpen] = useState(false)
  const closing = useRef(false)
  useEffect(() => {
    function navigate() {
      closing.current = false
      setOpen(window.history.state?.briefReadyGraph === entry)
    }
    window.addEventListener('popstate', navigate)
    return () => window.removeEventListener('popstate', navigate)
  }, [entry])
  function expand() {
    // Only a marker goes in history. The brief stays in this tab's memory.
    try {
      window.history.pushState({ ...window.history.state, briefReadyGraph: entry }, '')
    } catch {
      // In restricted embeds the visible Back and Escape controls still work.
    }
    setOpen(true)
  }
  function close() {
    if (closing.current) return
    if (window.history.state?.briefReadyGraph === entry) {
      closing.current = true
      window.history.back()
    } else {
      setOpen(false)
    }
  }
  return (
    <>
      <button
        type="button"
        className="br-open-graph"
        aria-haspopup="dialog"
        onClick={expand}
        title="View the full dependency graph"
      >
        <Maximize2 />
        Full screen
      </button>
      {open && <Viewer {...props} close={close} />}
    </>
  )
}
