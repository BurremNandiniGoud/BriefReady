import { active, unique, type DependencyNode, type ReadinessResult } from '../services/contract'

export function readiness(nodes: DependencyNode[]): ReadinessResult {
  const decisions = unique(nodes).filter((n) => n.type === 'decision' && active(n))
  const total = decisions.length,
    confirmed = decisions.filter((n) => n.type === 'decision' && n.status === 'confirmed').length
  return {
    confirmed,
    total,
    outstanding: total - confirmed,
    score: total ? (confirmed / total) * 100 : null,
  }
}
export function band(score: number | null) {
  if (score === null) return 'Not enough information'
  if (score === 100) return 'All applicable decisions confirmed'
  if (score >= 90) return 'Mostly defined'
  if (score >= 70) return 'Nearly complete'
  if (score >= 40) return 'Partially defined'
  return 'Significant clarification needed'
}
export const percent = (score: number | null) =>
  score === null ? '—' : (score === 100 ? 100 : Math.min(99, Math.round(score))) + '%'
