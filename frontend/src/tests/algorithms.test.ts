import { describe, it, expect } from 'vitest'
import { DirectedGraph, graphFor } from '../algorithms/directedGraph'
import { PriorityQueue } from '../algorithms/priorityQueue'
import { rank, clientMessage } from '../algorithms/questionRanking'
import { readiness, band } from '../algorithms/readinessScore'
import { preview } from '../algorithms/scenarioEngine'
import { applyUpdate } from '../features/updates'
import { blank, documentFor, exportBrief } from '../features/document'
import { samples } from '../fixtures'
import {
  analysisSchema,
  updateSchema,
  type AnalysisResult,
  type Decision,
} from '../services/contract'

const [restaurant, shop, folio] = samples
const decision = (id: string, status: Decision['status'] = 'missing'): Decision => ({
  id,
  type: 'decision',
  title: id,
  status,
})
const after = applyUpdate(restaurant, restaurant.update)
function diamond() {
  const g = new DirectedGraph()
  for (const id of ['a', 'b', 'c', 'd', 'island']) g.addNode(decision(id))
  g.addEdge('a', 'b')
  g.addEdge('a', 'c')
  g.addEdge('b', 'd')
  g.addEdge('c', 'd')
  return g
}
describe('directed dependency graph', () => {
  it('uses breadth-first order, ignores duplicate edges and visits each decision once', () => {
    const g = diamond()
    g.addEdge('a', 'b')
    expect(g.edges()).toHaveLength(4)
    expect(g.bfs('a')).toEqual(['b', 'c', 'd'])
    expect(g.affected('a')).toHaveLength(3)
  })
  it('distinguishes prerequisites at each distance', () => {
    expect(diamond().direct('d')).toEqual(['b', 'c'])
    expect(diamond().indirect('d')).toEqual(['a'])
  })
  it('handles cycles, loops, missing and disconnected nodes', () => {
    const g = diamond()
    g.addEdge('d', 'a')
    g.addEdge('a', 'a')
    expect(g.bfs('a')).toEqual(['b', 'c', 'd'])
    expect(g.bfs('island')).toEqual([])
    expect(g.bfs('absent')).toEqual([])
    expect(g.bfs('a', true)).toEqual(['d', 'b', 'c'])
  })
  it('removes edges and nodes from both indices', () => {
    const g = diamond()
    g.removeNode('b')
    g.removeEdge('c', 'd')
    expect(g.bfs('a')).toEqual(['c'])
    expect(g.direct('d')).toEqual([])
  })
  it('counts active unresolved decisions and follows paths through confirmed nodes', () => {
    const g = diamond()
    g.addNode(decision('b', 'confirmed'))
    g.addNode({ ...decision('c'), applicable: false })
    g.addEdge('a', 'island', true)
    expect(g.affected('a').map((n) => n.id)).toEqual(['d'])
    expect(
      graphFor(restaurant)
        .affected('ask-method')
        .map((n) => n.id),
    ).toEqual(['method', 'approval'])
  })
})
describe('heap and ranking', () => {
  it('inserts, promotes, demotes and prevents duplicates', () => {
    const q = new PriorityQueue<{ id: string; score: number }>((a, b) => a.score - b.score)
    ;[3, 7, 1, 4, 5, 2, 9].forEach((n) => q.push({ id: String(n), score: n }))
    q.push({ id: '1', score: 12 })
    q.push({ id: '9', score: 0 })
    expect(q.size).toBe(7)
    expect(Array.from({ length: 7 }, () => q.pop()?.score)).toEqual([12, 7, 5, 4, 3, 2, 0])
    expect(q.pop()).toBeUndefined()
  })
  it('falls back to dependency counts and breaks ties by ID', () => {
    const data: AnalysisResult = {
      id: 'test',
      title: 'Test',
      nodes: [
        decision('x'),
        ...['z', 'a', 'a'].map((id) => ({
          id,
          type: 'question' as const,
          decisionId: 'x',
          title: id,
        })),
      ],
      edges: [],
    }
    expect(rank(data).map((q) => [q.id, q.score])).toEqual([
      ['a', 100],
      ['z', 100],
    ])
  })
  it('uses only available factors and reprioritises after a reply', () => {
    // Two of three maximum affected decisions. Omit the unavailable urgency weight.
    const expected = Math.round(((40 * (2 / 3) + 30 + 20) / 90) * 100)
    expect(rank(restaurant)[0]).toMatchObject({ id: 'ask-method', score: expected })
    expect(rank(restaurant).find((q) => q.id === 'ask-text')?.impact).toBe(3)
    expect(rank(after.data).find((q) => q.id === 'ask-text')?.impact).toBe(2)
    expect(rank(after.data).map((q) => q.id)).toEqual(['ask-text', 'ask-approval'])
    expect(clientMessage(rank(after.data))).not.toContain('live table')
  })
})
describe('readiness', () => {
  it('matches the four confirmed decisions in the proposal', () => {
    expect(readiness(restaurant.nodes)).toEqual({
      confirmed: 4,
      total: 8,
      score: 50,
      outstanding: 4,
    })
  })
  it('matches six confirmed decisions after the reply without changing photos', () => {
    expect(readiness(after.data.nodes)).toEqual({
      confirmed: 6,
      total: 8,
      score: 75,
      outstanding: 2,
    })
    expect(after.data.nodes.find((n) => n.id === 'photo')).toBe(
      restaurant.nodes.find((n) => n.id === 'photo'),
    )
    expect(after.changes.find((n) => n.id === 'method')?.source?.messageId).toBe('reply')
  })
  it('shows insufficient information when only ignored items are present', () => {
    const result = readiness([
      decision('a', 'excluded'),
      decision('b', 'unsupported'),
      { ...decision('c'), applicable: false },
      { ...decision('d'), scenarioId: 'choice' },
      { id: 'e', type: 'deliverable', title: 'e', checked: true },
    ])
    expect(result.score).toBeNull()
    expect(band(result.score)).toBe('Not enough information')
  })
  it('handles 0%, 100%, duplicate IDs and unclear decisions', () => {
    expect(readiness([decision('a', 'unclear'), decision('b')]).score).toBe(0)
    expect(readiness([decision('x', 'confirmed'), decision('x', 'confirmed')])).toMatchObject({
      total: 1,
      score: 100,
    })
  })
})
describe('examples and scenario isolation', () => {
  for (const data of [restaurant, shop, folio]) {
    it(data.title + ' conforms to the transport structure', () => {
      expect(analysisSchema.safeParse(data).success).toBe(true)
      expect(updateSchema.safeParse(data.update).success).toBe(true)
      expect(rank(data).length).toBeGreaterThan(0)
      for (const n of data.nodes)
        for (const s of n.sources ?? []) {
          if (s.start !== undefined) expect(data.request.slice(s.start, s.end)).toBe(s.quote)
        }
    })
    it(data.title + ' switches only hypothetical items', () => {
      const original = JSON.stringify(data)
      const options = data.nodes.filter((n) => n.type === 'scenario')
      const a = preview(data, options[0]),
        b = preview(data, options[1])
      expect(a.items.length).toBeGreaterThan(0)
      expect(a.items.some((n) => b.items.includes(n))).toBe(false)
      expect(a.readiness.total).toBe(readiness(data.nodes).total + 1)
      expect(a.readiness.confirmed).toBe(readiness(data.nodes).confirmed + 1)
      expect(JSON.stringify(data)).toBe(original)
      expect(exportBrief(documentFor(data, blank()))).not.toContain(a.items[0].title)
    })
  }
  it('keeps draft overrides and newly supplied sources after upserts', () => {
    const edits = {
      ...blank(),
      text: { launch: 'Review launch with client' },
      checks: { site: true },
    }
    const md = exportBrief(documentFor(after.data, edits), true)
    expect(md).toContain('Review launch with client (User-modified)')
    expect(md).toContain('Client reply “Please launch on 24 January.”')
    expect(md).toContain('[x] Build a one-page')
    expect(md).not.toContain('live table availability')
  })
})
