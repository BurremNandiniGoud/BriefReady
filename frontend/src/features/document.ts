import {
  active,
  isItem,
  sections,
  type AnalysisResult,
  type DependencyNode,
  type Section,
  type SourceReference,
} from '../services/contract'
import { rank } from '../algorithms/questionRanking'

export type Line = {
  id: string
  text: string
  section: Section
  checked?: boolean
  origin?: 'User-added' | 'User-modified' | 'Manual answer'
  sources?: SourceReference[]
}
export interface Edits {
  title?: string
  names: Partial<Record<Section, string>>
  text: Record<string, string>
  removed: string[]
  checks: Record<string, boolean>
  extra: Line[]
  order: Partial<Record<Section, string[]>>
}
export const blank = (): Edits => ({
  names: {},
  text: {},
  removed: [],
  checks: {},
  extra: [],
  order: {},
})
export type Block = { id: Section; title: string; lines: Line[] }
export interface DocumentModel {
  title: string
  blocks: Block[]
}
export function sectionFor(n: DependencyNode): Section {
  if (isItem(n)) {
    if (n.status === 'unclear' || n.status === 'missing') return n.status
    if (n.status === 'excluded') return 'exclusions'
  }
  if (n.type === 'exclusion') return 'exclusions'
  if (n.type === 'question') return 'questions'
  if (n.type === 'deliverable') return 'deliverables'
  return n.section ?? 'confirmed'
}
export function textOf(n: DependencyNode, edits: Edits) {
  return Object.hasOwn(edits.text, n.id) ? edits.text[n.id] : n.title
}
export function referenceText(s: SourceReference) {
  return (
    s.label +
    (s.quote
      ? ' “' + s.quote + '”'
      : s.start !== undefined
        ? ' [' + s.start + '–' + s.end + ']'
        : '')
  )
}
export function documentFor(
  data: AnalysisResult,
  edits: Edits,
  manualIds: string[] = [],
): DocumentModel {
  const nodes = data.nodes.filter(
    (n) =>
      (active(n) && n.type !== 'question') ||
      ((n.type === 'exclusion' || (isItem(n) && n.status === 'excluded')) &&
        !n.scenarioId &&
        n.applicable !== false),
  )
  const lines: Line[] = [...nodes, ...rank(data)].map((n) => ({
    section: sectionFor(n),
    id: n.id,
    text: n.title,
    sources: n.sources,
    origin: manualIds.includes(n.id) ? 'Manual answer' : undefined,
    checked: n.type === 'deliverable' ? !!n.checked : undefined,
  }))
  const refs = lines.flatMap((n) =>
    (n.sources ?? []).map((s, i): Line => ({
      id: 'ref:' + n.id + ':' + i,
      section: 'sources',
      text: n.text + ' — ' + referenceText(s),
    })),
  )
  const all = [...lines, ...refs, ...edits.extra]
    .filter((l) => !edits.removed.includes(l.id))
    .map((l) => {
      const line = { ...l }
      if (Object.hasOwn(edits.text, l.id)) {
        line.text = edits.text[l.id]
        if (!line.origin || line.origin === 'Manual answer') line.origin = 'User-modified'
      }
      if (Object.hasOwn(edits.checks, l.id)) line.checked = edits.checks[l.id]
      return line
    })
  const blocks = (Object.keys(sections) as Section[]).map((id) => {
    const pos = new Map(edits.order[id]?.map((v, i) => [v, i]))
    return {
      id,
      title: edits.names[id] ?? sections[id],
      lines: all
        .filter((l) => l.section === id)
        .sort((a, b) => (pos.get(a.id) ?? Infinity) - (pos.get(b.id) ?? Infinity)),
    }
  })
  return { title: edits.title ?? data.title, blocks }
}
export function blockText(block: Block, md = false) {
  const lines = block.lines
    .filter((l) => l.text.trim())
    .map((l) => {
      const check = l.checked === undefined ? '' : l.checked ? '[x] ' : '[ ] '
      const prefix = l.origin ? ' (' + l.origin + ')' : ''
      return (md ? '- ' : check ? '' : '• ') + check + l.text + prefix
    })
  return lines.length
    ? (md ? '## ' : '') + (block.title || sections[block.id]) + '\n' + lines.join('\n')
    : ''
}
export function exportBrief(doc: DocumentModel, md = false) {
  return [
    (md ? '# ' : '') + (doc.title.trim() || 'Untitled brief'),
    ...doc.blocks.map((b) => blockText(b, md)),
  ]
    .filter(Boolean)
    .join('\n\n')
}
export function download(doc: DocumentModel, md: boolean) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([exportBrief(doc, md)], { type: md ? 'text/markdown' : 'text/plain' }),
  )
  link.href = url
  link.download = 'briefready.' + (md ? 'md' : 'txt')
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
