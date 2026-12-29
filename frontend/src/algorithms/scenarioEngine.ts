import { type AnalysisResult, type Scenario } from '../services/contract'
import { readiness } from './readinessScore'
import { graphFor } from './directedGraph'

export function preview(data: AnalysisResult, scenario: Scenario) {
  const items = data.nodes.filter((n) => n.scenarioId === scenario.id && n.applicable !== false)
  const simulated = data.nodes.map((n) =>
    n.id === scenario.decisionId && n.type === 'decision'
      ? { ...n, status: 'confirmed' as const }
      : n.scenarioId === scenario.id
        ? { ...n, scenarioId: undefined }
        : n,
  )
  const graph = graphFor(data)
  const affected = graph
    .affected(scenario.decisionId, false)
    .filter((n) => !n.scenarioId || n.scenarioId === scenario.id)
  return { items, affected, readiness: readiness(simulated) }
}
