import { active, type AnalysisResult, type ClarificationQuestion } from '../services/contract'
import { graphFor } from './directedGraph'
import { PriorityQueue } from './priorityQueue'

export const bands = ['Critical', 'High priority', 'Medium priority', 'Low priority']
export interface Ranked extends ClarificationQuestion {
  score: number
  impact: number
  band: string
  reason: string
}
export function rank(data: AnalysisResult) {
  const graph = graphFor(data)
  const questions = [...graph.nodes.values()].filter((n): n is ClarificationQuestion => {
    if (n.type !== 'question' || !active(n) || n.resolved) return false
    const d = graph.nodes.get(n.decisionId)
    return !!d && d.type === 'decision' && active(d) && d.status !== 'confirmed'
  })
  const counts = questions.map((q) => graph.affected(q.id).length)
  const max = counts.reduce((a, b) => Math.max(a, b), 1)
  const queue = new PriorityQueue<Ranked>(
    (a, b) => a.score - b.score || a.impact - b.impact || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
  )
  questions.forEach((q, i) => {
    const impact = counts[i]
    const factors: [string, number | undefined, number][] = [
      ['dependency impact', (100 * impact) / max, 40],
      ['blocking importance', q.blocking, 30],
      ['scope impact', q.scope, 20],
      ['urgency', q.urgency, 10],
    ]
    let sum = 0,
      weight = 0
    const reasons: string[] = []
    for (const [name, value, w] of factors) {
      if (value === undefined) continue
      sum += value * w
      weight += w
      if (value >= 70) reasons.push(name)
    }
    const score = Math.round(sum / weight)
    const band = bands[score >= 85 ? 0 : score >= 65 ? 1 : score >= 40 ? 2 : 3]
    queue.push({
      ...q,
      impact,
      score,
      band,
      reason: reasons.length
        ? 'High ' + reasons.join(', ')
        : 'Lower relative impact on open decisions',
    })
  })
  const sorted: Ranked[] = []
  while (queue.size) sorted.push(queue.pop()!)
  return sorted
}
export function clientMessage(questions: Ranked[]) {
  return (
    'Hi,\n\nCould you clarify the following before we finalise the project brief?\n\n' +
    questions.map((q, i) => i + 1 + '. ' + q.title).join('\n') +
    '\n\nThank you!'
  )
}
