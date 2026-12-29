import {
  active,
  type AnalysisResult,
  type DependencyNode,
  type Decision,
  type DependencyEdge,
} from '../services/contract'

// Arrows run from prerequisite to dependent. Maintain both indices for reverse searches.
export class DirectedGraph {
  nodes = new Map<string, DependencyNode>()
  private out = new Map<string, Set<string>>()
  private incoming = new Map<string, Set<string>>()
  private dashed = new Map<string, Set<string>>()
  addNode(n: DependencyNode) {
    this.nodes.set(n.id, n)
    if (!this.out.has(n.id)) {
      this.out.set(n.id, new Set())
      this.incoming.set(n.id, new Set())
      this.dashed.set(n.id, new Set())
    }
  }
  removeNode(id: string) {
    this.out.get(id)?.forEach((to) => this.removeEdge(id, to))
    this.incoming.get(id)?.forEach((from) => this.removeEdge(from, id))
    this.out.delete(id)
    this.incoming.delete(id)
    this.nodes.delete(id)
    this.dashed.delete(id)
  }
  addEdge(from: string, to: string, hypothetical = false) {
    if (!this.nodes.has(from) || !this.nodes.has(to)) return
    this.out.get(from)!.add(to)
    this.incoming.get(to)!.add(from)
    if (hypothetical) this.dashed.get(from)!.add(to)
  }
  removeEdge(from: string, to: string) {
    this.out.get(from)?.delete(to)
    this.incoming.get(to)?.delete(from)
    this.dashed.get(from)?.delete(to)
  }
  edges(): DependencyEdge[] {
    return [...this.out].flatMap(([from, tos]) =>
      [...tos].map((to) => ({ from, to, hypothetical: this.dashed.get(from)!.has(to) })),
    )
  }
  direct(id: string) {
    return [...(this.incoming.get(id) ?? [])]
  }
  indirect(id: string) {
    const direct = this.incoming.get(id)
    return this.bfs(id, true).filter((key) => !direct?.has(key))
  }
  bfs(root: string, reverse = false, onlyActive = false) {
    if (!this.nodes.has(root)) return []
    const visited = new Set([root]),
      queue = [root],
      adj = reverse ? this.incoming : this.out
    for (let head = 0; head < queue.length; head++) {
      const id = queue[head]
      for (const next of adj.get(id) ?? []) {
        if (visited.has(next)) continue
        const dashed = reverse ? this.dashed.get(next)?.has(id) : this.dashed.get(id)?.has(next)
        if (onlyActive && (dashed || !active(this.nodes.get(next)!))) continue
        queue.push(next)
        visited.add(next)
      }
    }
    return queue.slice(1)
  }
  affected(id: string, unresolvedOnly = true) {
    return this.bfs(id, false, unresolvedOnly)
      .map((k) => this.nodes.get(k)!)
      .filter(
        (n): n is Decision =>
          n.type === 'decision' && (!unresolvedOnly || n.status !== 'confirmed'),
      )
  }
}
export function graphFor(data: AnalysisResult) {
  const graph = new DirectedGraph()
  data.nodes.filter((n) => n.applicable !== false).forEach((n) => graph.addNode(n))
  for (const n of graph.nodes.values()) {
    if (n.type === 'question') graph.addEdge(n.id, n.decisionId, !!n.scenarioId)
    if (n.type === 'scenario') graph.addEdge(n.decisionId, n.id, true)
    if (n.scenarioId) graph.addEdge(n.scenarioId, n.id, true)
  }
  data.edges.forEach(({ from, to, hypothetical }) => {
    const possible = [graph.nodes.get(from), graph.nodes.get(to)].some(
      (n) => n?.scenarioId || n?.type === 'scenario',
    )
    graph.addEdge(from, to, hypothetical || possible)
  })
  return graph
}
