import {
  label,
  type DependencyNode,
  type AnalysisResult,
  type ClientReplyUpdate,
  type ChangeRecord,
} from '../services/contract'
function describe(n: DependencyNode) {
  return (
    n.title +
    ' · ' +
    label(n) +
    (n.type === 'question' && n.answer ? ' · ' + n.answer : '') +
    (n.type === 'deliverable' && n.checked ? ' · done' : '')
  )
}
export function applyUpdate(data: AnalysisResult, delta: ClientReplyUpdate) {
  const nodes = new Map(data.nodes.map((n) => [n.id, n]))
  const changes: ChangeRecord[] = []
  const timestamp = Date.now()
  for (const n of delta.upserts) {
    const old = nodes.get(n.id)
    nodes.set(n.id, n)
    if (!old || JSON.stringify(old) !== JSON.stringify(n))
      changes.push({
        id: n.id,
        previous: old ? describe(old) : 'Not present',
        updated: describe(n),
        reason: delta.reason,
        source: n.sources?.[0],
        timestamp,
      })
  }
  const edges = data.edges.filter(
    (e) => !delta.removeEdges?.some((x) => x.to === e.to && x.from === e.from),
  )
  for (const e of delta.addEdges ?? []) {
    const i = edges.findIndex((x) => e.to === x.to && e.from === x.from)
    if (i < 0) edges.push(e)
    else edges[i] = e
  }
  return { data: { ...data, nodes: [...nodes.values()], edges }, changes }
}
