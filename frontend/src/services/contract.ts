import { z } from 'zod'

export const sections = {
  overview: 'Project overview',
  confirmed: 'Confirmed scope',
  functional: 'Functional requirements',
  deliverables: 'Deliverables',
  responsibilities: 'Responsibilities',
  content: 'Content requirements',
  deadlines: 'Deadlines',
  constraints: 'Constraints',
  exclusions: 'Explicit exclusions',
  unclear: 'Unclear requirements',
  missing: 'Missing decisions',
  questions: 'Client clarification questions',
  acceptance: 'Acceptance criteria',
  sources: 'Source references',
}
export type Section = keyof typeof sections
const id = z.string().min(1)
const reference = z.object({
  messageId: id,
  label: id,
  quote: z.string().optional(),
  start: z.int().nonnegative().optional(),
  end: z.int().nonnegative().optional(),
})
const factor = z.number().min(0).max(100).optional()
const common = z.object({
  id,
  title: id,
  description: z.string().optional(),
  sources: z.array(reference).optional(),
  applicable: z.boolean().optional(),
  scenarioId: id.optional(),
  section: z
    .enum([
      'overview',
      'confirmed',
      'functional',
      'responsibilities',
      'content',
      'deadlines',
      'constraints',
      'acceptance',
    ])
    .optional(),
})
const status = z.enum(['confirmed', 'unclear', 'missing', 'excluded', 'unsupported'])
const node = z.discriminatedUnion('type', [
  common.extend({ type: z.literal('decision'), status }),
  common.extend({ type: z.literal('requirement'), status }),
  common.extend({ type: z.literal('deliverable'), checked: z.boolean().optional() }),
  common.extend({
    type: z.literal('question'),
    decisionId: id,
    answer: z.string().optional(),
    resolved: z.boolean().optional(),
    blocking: factor,
    scope: factor,
    urgency: factor,
  }),
  common.extend({ type: z.literal('scenario'), decisionId: id }),
  common.extend({ type: z.literal('exclusion') }),
  common.extend({ type: z.literal('conflict') }),
  common.extend({ type: z.literal('unsupported') }),
])
const edge = z.object({ from: id, to: id, hypothetical: z.boolean().optional() })
export const analysisSchema = z.object({
  id,
  title: id,
  nodes: z.array(node),
  edges: z.array(edge),
})
export const updateSchema = z.object({
  messageId: id,
  upserts: z.array(node),
  addEdges: z.array(edge).optional(),
  removeEdges: z.array(edge).optional(),
  reason: z.string().optional(),
})
export type AnalysisResult = z.infer<typeof analysisSchema>
export type ClientReplyUpdate = z.infer<typeof updateSchema>
export type SourceReference = z.infer<typeof reference>
export type DependencyNode = z.infer<typeof node>
export type DependencyEdge = z.infer<typeof edge>
export type Requirement = Extract<DependencyNode, { type: 'requirement' }>
export type Decision = Extract<DependencyNode, { type: 'decision' }>
export type ClarificationQuestion = Extract<DependencyNode, { type: 'question' }>
export type Deliverable = Extract<DependencyNode, { type: 'deliverable' }>
export type Scenario = Extract<DependencyNode, { type: 'scenario' }>
export interface ChangeRecord {
  id: string
  previous: string
  updated: string
  reason?: string
  source?: SourceReference
  timestamp: number
}
export interface ReadinessResult {
  confirmed: number
  total: number
  outstanding: number
  score: number | null
}
export type Item = Decision | Requirement
export function isItem(n: DependencyNode): n is Item {
  return n.type === 'decision' || n.type === 'requirement'
}
export function active(n: DependencyNode) {
  return (
    n.applicable !== false &&
    !n.scenarioId &&
    n.type !== 'scenario' &&
    n.type !== 'unsupported' &&
    n.type !== 'conflict' &&
    n.type !== 'exclusion' &&
    !(isItem(n) && (n.status === 'excluded' || n.status === 'unsupported'))
  )
}
export function label(n: DependencyNode) {
  if (n.scenarioId || n.type === 'scenario') return 'possible scope'
  if (n.applicable === false) return 'inactive'
  if (isItem(n)) return n.status
  if (n.type === 'question' && n.resolved) return 'resolved'
  return n.type
}
export const unique = (nodes: DependencyNode[]) => [
  ...new Map(nodes.map((n) => [n.id, n])).values(),
]
